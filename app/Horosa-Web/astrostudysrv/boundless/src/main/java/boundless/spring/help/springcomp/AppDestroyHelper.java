package boundless.spring.help.springcomp;

import java.util.concurrent.TimeUnit;

import org.springframework.context.ApplicationListener;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.stereotype.Component;

import com.netflix.hystrix.Hystrix;
import com.netflix.hystrix.util.HystrixTimer;

import boundless.log.QueueLog;
import boundless.types.cache.CacheFactory;
import boundless.types.period.CronTask;
import boundless.utility.CalculatePool;
import boundless.utility.PeriodTask;
import boundless.utility.ProcessUtility;
import boundless.utility.SerialCalculatePool;
import rx.schedulers.Schedulers;

/** 应用关闭时收掉自家起过的线程池与定时器;一项失败不挡后面的。日志队列倒数第二个关(前面的收尾还要写日志)。 */
@Component
public class AppDestroyHelper implements ApplicationListener<ContextClosedEvent>{

	public static void shutdownAll(){
		quietly(PeriodTask::shutdown);
		quietly(CronTask::shutdown);
		quietly(HystrixTimer::reset);
		quietly(()->Hystrix.reset(1, TimeUnit.MILLISECONDS));
		quietly(CalculatePool::shutdown);
		quietly(SerialCalculatePool::shutdown);
		quietly(ProcessUtility::shutdown);
		quietly(CacheFactory::close);
		quietly(QueueLog::shutdown);
		quietly(Schedulers::shutdown);
	}

	private static void quietly(Runnable step){
		try{
			step.run();
		}catch(Exception e){
			e.printStackTrace();
		}
	}

	@Override
	public void onApplicationEvent(ContextClosedEvent event) {
		shutdownAll();
	}

}
