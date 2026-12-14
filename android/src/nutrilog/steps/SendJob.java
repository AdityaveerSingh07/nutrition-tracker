package nutrilog.steps;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Sends the steps about every 15 minutes, also after a restart. */
public final class SendJob extends JobService {
    static final int ID = 1;
    static void schedule(Context c) {
        JobScheduler jobs = c.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(ID) != null) return;
        jobs.schedule(new JobInfo.Builder(ID, new ComponentName(c, SendJob.class)).setPeriodic(15 * 60 * 1000L)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
    static void cancel(Context c) { c.getSystemService(JobScheduler.class).cancel(ID); }
    @Override public boolean onStartJob(JobParameters job) {
        new Thread(() -> {
            try { Steps.send(getApplicationContext()); } catch (RuntimeException e) { android.util.Log.w("NutriLogSteps", e); }
            jobFinished(job, false);
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters job) { return false; }
}
