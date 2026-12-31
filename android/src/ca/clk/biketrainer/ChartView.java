package ca.clk.biketrainer;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;

/** The workout as coloured blocks, with your power and the current position drawn over it. */
final class ChartView extends View {
    private final Plan plan;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final float dp;
    private int ftp, now = -1;
    private int[] trace;

    ChartView(Context c, Plan plan) {
        super(c);
        this.plan = plan;
        dp = c.getResources().getDisplayMetrics().density;
        setContentDescription(plan.name + ", " + plan.total / 60 + " minutes, " + plan.steps.size() + " steps");
    }

    void update(int ftp, int now, int[] trace) { this.ftp = ftp; this.now = now; this.trace = trace; invalidate(); }

    static int color(double percent) {
        if (percent < 56) return 0xFF6B7785;
        if (percent < 76) return 0xFF3B82F6;
        if (percent < 88) return 0xFF2BB673;
        if (percent < 106) return 0xFFE0A81E;
        if (percent < 121) return 0xFFF07A2B;
        return 0xFFE5484D;
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight();
        double top = 120;
        for (Plan.Step s : plan.steps) top = Math.max(top, Math.max(Math.max(s.from, s.to), s.kind == Plan.RUN ? Plan.effort(s.run) : 0) * 1.05);
        paint.setStyle(Paint.Style.FILL);
        for (Plan.Step s : plan.steps) {
            float x0 = w * s.start / plan.total, x1 = w * (s.start + s.seconds) / plan.total;
            if (x1 - x0 > 3 * dp) x1 -= dp;
            boolean run = s.kind == Plan.RUN;
            double a = s.erg() ? s.from : run ? Plan.effort(s.run) : 100, b = s.erg() ? s.to : a;
            paint.setColor(s.erg() || run ? color(Math.max(a, b)) : 0xFF8B5CF6);
            paint.setAlpha(now >= s.start + s.seconds ? 110 : 255);
            Path p = new Path();
            p.moveTo(x0, h);
            p.lineTo(x0, (float) (h - h * a / top));
            p.lineTo(x1, (float) (h - h * b / top));
            p.lineTo(x1, h);
            p.close();
            c.drawPath(p, paint);
        }
        if (trace != null && ftp > 0) {
            // One point per pixel column: the average power in it
            paint.setColor(0xFFFFFFFF);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.5f * dp);
            Path p = new Path();
            boolean pen = false;
            int columns = (int) Math.max(1, Math.min(w / (2 * dp), trace.length));
            for (int i = 0; i < columns; i++) {
                int from = (int) ((long) i * trace.length / columns), to = (int) ((long) (i + 1) * trace.length / columns);
                long sum = 0; int n = 0;
                for (int k = from; k < to; k++) if (trace[k] > 0) { sum += trace[k]; n++; }
                if (n == 0) { pen = false; continue; }
                float x = w * (from + to) / 2f / trace.length;
                float y = (float) Math.max(dp, h - h * (100.0 * sum / n / ftp) / top);
                if (pen) p.lineTo(x, y); else p.moveTo(x, y);
                pen = true;
            }
            c.drawPath(p, paint);
        }
        if (now >= 0 && now <= plan.total) {
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(0xFFFFFFFF);
            float x = w * now / plan.total;
            c.drawRect(x - dp, 0, x + dp, h, paint);
        }
    }
}
