# shellcheck shell=bash
# 被 build_linux.sh / package_runtime_payload_linux.sh source:按本机架构定资产名里的短名与钉死的工具链。
# 只原生构建(不交叉编译):运行时包里的 Python 原生扩展要在目标架构上现编。
#   x86_64  → x64    (资产名 …-linux-x64.*,沿用首版的名字)
#   aarch64 → arm64  (资产名 …-linux-arm64.*)
# 工具链版本两个架构相同,与 horosa-skill contracts/runtime_toolchain.json 的 linux 条目同一组;sha256 取自各自发布页的校验和文件。
case "$(uname -m)" in
  x86_64)
    HOROSA_ARCH_TAG="x64"
    PY_STANDALONE_URL="https://github.com/astral-sh/python-build-standalone/releases/download/20261110/cpython-3.12.16%2B20261110-x86_64-unknown-linux-gnu-install_only.tar.gz"
    PY_STANDALONE_SHA256="c2f87d4b4e8db3abddb0f116c6ccfc503d0cbdbb9ee8faacddad1b679ec12e99"
    JDK_URL="https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.20.1%2B1/OpenJDK17U-jdk_x64_linux_hotspot_17.0.20.1_1.tar.gz"
    JDK_SHA256="3808d1d15e3ec6bd5b84057fb5d84c33d8a1536a258146bcea2e603fc726e08e"
    ;;
  aarch64 | arm64)
    HOROSA_ARCH_TAG="arm64"
    PY_STANDALONE_URL="https://github.com/astral-sh/python-build-standalone/releases/download/20261110/cpython-3.12.16%2B20261110-aarch64-unknown-linux-gnu-install_only.tar.gz"
    PY_STANDALONE_SHA256="4792f81750282597fb2a3389fe18b945ed2ba6aad5e45ad406d122c58cb33081"
    JDK_URL="https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.20.1%2B1/OpenJDK17U-jdk_aarch64_linux_hotspot_17.0.20.1_1.tar.gz"
    JDK_SHA256="457b57af8f9c93ec39080bb8c764f559dc8c89a6da1a39d718a400b7890d3e41"
    ;;
  *)
    echo "ERROR: 不支持的架构 $(uname -m)(只出 x86_64 与 aarch64)" >&2
    exit 1
    ;;
esac
HOROSA_ARCH="$(uname -m)"
# 配置里的资产名按 x64 写(release_config.linux.json);别的架构把 linux-x64 换成 linux-<短名>(桌面壳 config.rs 同一条规则)
horosa_arch_name(){ printf '%s' "${1//linux-x64/linux-${HOROSA_ARCH_TAG}}"; }
export HOROSA_ARCH HOROSA_ARCH_TAG
