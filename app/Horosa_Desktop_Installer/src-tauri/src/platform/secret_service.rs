//! AI 接口密钥的主密钥,存在系统密钥环(freedesktop Secret Service:GNOME Keyring、KWallet、KeePassXC……)。
//! 任何失败都回 Err,前端退回不加密的存法。已有主密钥时绝不另建:旧密文会永久解不开。

use crate::*;
use std::collections::HashMap as Map;
use std::sync::mpsc;
use zbus::blocking::{connection::Builder, Connection, Proxy};
use zbus::proxy::CacheProperties;
use zbus::zvariant::{OwnedObjectPath, OwnedValue, Value};

const BUS: &str = "org.freedesktop.secrets";
const SERVICE_PATH: &str = "/org/freedesktop/secrets";
const NO_OBJECT: &str = "/";
const CALL_TIMEOUT: Duration = Duration::from_secs(20);
/// 等用户在系统弹窗里输密码
const PROMPT_TIMEOUT: Duration = Duration::from_secs(180);
const KEY_BYTES: usize = 32;

/// (会话, 参数, 内容, 内容类型)
type Secret = (OwnedObjectPath, Vec<u8>, Vec<u8>, String);

/// 主密钥(32 字节的 base64)。第一次调用时生成;密钥环锁着就请用户解锁。会阻塞,不要在主线程调。
pub(crate) fn ai_master_key() -> Result<String> {
    // 两扇窗口同时来取时,不能各建一把
    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
    let _guard = ONE_AT_A_TIME.lock().unwrap_or_else(|e| e.into_inner());
    Keyring::open()?.master_key()
}

struct Keyring {
    bus: Connection,
    session: OwnedObjectPath,
}

impl Keyring {
    fn open() -> Result<Self> {
        let bus = Builder::session()?
            .method_timeout(CALL_TIMEOUT)
            .build()
            .context("connect to the session bus")?;
        let (_, session): (OwnedValue, OwnedObjectPath) = proxy(&bus, SERVICE_PATH, "Service")?
            .call("OpenSession", &("plain", Value::from("")))
            .context("no system keyring")?;
        Ok(Self { bus, session })
    }

    fn master_key(&self) -> Result<String> {
        let service = proxy(&self.bus, SERVICE_PATH, "Service")?;
        let collection: OwnedObjectPath = service.call("ReadAlias", &("default",))?;
        if collection.as_str() == NO_OBJECT {
            return Err(anyhow!("the system keyring has no default collection"));
        }
        // 先解锁再找:有的实现对锁着的密钥环直接回「没有」
        if proxy(&self.bus, collection.as_str(), "Collection")?.get_property("Locked")? {
            self.unlock(&collection)?;
        }
        if let Some(item) = self.find()? {
            return self.read(&item);
        }
        self.create(&collection)?;
        let item = self
            .find()?
            .context("the system keyring did not keep the new master key")?;
        self.read(&item)
    }

    fn find(&self) -> Result<Option<OwnedObjectPath>> {
        let (open, locked): (Vec<OwnedObjectPath>, Vec<OwnedObjectPath>) =
            proxy(&self.bus, SERVICE_PATH, "Service")?.call("SearchItems", &(attributes(),))?;
        if let Some(item) = open.into_iter().next() {
            return Ok(Some(item));
        }
        let Some(item) = locked.into_iter().next() else {
            return Ok(None);
        };
        self.unlock(&item)?;
        Ok(Some(item))
    }

    fn read(&self, item: &OwnedObjectPath) -> Result<String> {
        let (secret,): (Secret,) =
            proxy(&self.bus, item.as_str(), "Item")?.call("GetSecret", &(&self.session,))?;
        let key = String::from_utf8(secret.2).context("the stored master key is not text")?;
        match BASE64_STANDARD.decode(key.trim()) {
            Ok(bytes) if bytes.len() == KEY_BYTES => Ok(key.trim().to_string()),
            _ => Err(anyhow!(
                "the stored master key is damaged; leaving it alone"
            )),
        }
    }

    fn create(&self, collection: &OwnedObjectPath) -> Result<()> {
        let mut bytes = [0u8; KEY_BYTES];
        File::open("/dev/urandom")?.read_exact(&mut bytes)?;
        let key = BASE64_STANDARD.encode(bytes).into_bytes();
        let properties = Map::from([
            (
                "org.freedesktop.Secret.Item.Label",
                Value::from("Horosa (星阙) AI master key"),
            ),
            (
                "org.freedesktop.Secret.Item.Attributes",
                Value::from(attributes()),
            ),
        ]);
        let secret = (&self.session, Vec::<u8>::new(), key, "text/plain");
        let (_, prompt): (OwnedObjectPath, OwnedObjectPath) =
            proxy(&self.bus, collection.as_str(), "Collection")?
                .call("CreateItem", &(properties, secret, false))?;
        self.answer(&prompt)
    }

    fn unlock(&self, object: &OwnedObjectPath) -> Result<()> {
        let (_, prompt): (Vec<OwnedObjectPath>, OwnedObjectPath) =
            proxy(&self.bus, SERVICE_PATH, "Service")?.call("Unlock", &(vec![object],))?;
        self.answer(&prompt)
    }

    /// 让密钥环弹它自己的窗口,等用户处理完。
    fn answer(&self, prompt: &OwnedObjectPath) -> Result<()> {
        if prompt.as_str() == NO_OBJECT {
            return Ok(());
        }
        let dialog = proxy(&self.bus, prompt.as_str(), "Prompt")?;
        let mut completed = dialog.receive_signal("Completed")?;
        let (tell, told) = mpsc::channel();
        thread::spawn(move || {
            let dismissed = completed
                .next()
                .and_then(|m| m.body().deserialize::<(bool, OwnedValue)>().ok())
                .map_or(true, |(dismissed, _)| dismissed);
            let _ = tell.send(dismissed);
        });
        dialog.call::<_, _, ()>("Prompt", &("",))?;
        match told.recv_timeout(PROMPT_TIMEOUT) {
            Ok(false) => Ok(()),
            Ok(true) => Err(anyhow!("the system keyring prompt was dismissed")),
            Err(_) => {
                let _ = dialog.call::<_, _, ()>("Dismiss", &());
                Err(anyhow!("the system keyring prompt timed out"))
            }
        }
    }
}

fn proxy(bus: &Connection, path: &str, interface: &str) -> Result<Proxy<'static>> {
    Ok(zbus::blocking::proxy::Builder::new(bus)
        .destination(BUS)?
        .path(path.to_string())?
        .interface(format!("org.freedesktop.Secret.{interface}"))?
        .cache_properties(CacheProperties::No)
        .build()?)
}

fn attributes() -> Map<&'static str, &'static str> {
    Map::from([
        ("service", "com.horosa.ai-provider-master"),
        ("account", "horosa"),
    ])
}
