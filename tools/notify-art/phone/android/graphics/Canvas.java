package android.graphics;

// (only for the preview on a computer: the few parts of android.graphics that NotoRow uses)
import java.awt.BasicStroke;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.geom.*;
import java.awt.image.BufferedImage;

public final class Canvas {
    private final java.util.ArrayDeque<Object[]> saved = new java.util.ArrayDeque<>();
    private final Graphics2D g;
    public Canvas(Bitmap b) {
        g = b.i.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
    }
    public void scale(float x, float y) { g.scale(x, y); }
    public void translate(float x, float y) { g.translate(x, y); }
    public void rotate(float a) { g.rotate(Math.toRadians(a)); }
    public void rotate(float a, float x, float y) { g.rotate(Math.toRadians(a), x, y); }
    public int save() { saved.push(new Object[] {g.getTransform(), g.getClip()}); return 0; }
    public void restore() { Object[] o = saved.pop(); g.setTransform((AffineTransform) o[0]); g.setClip((Shape) o[1]); }
    public boolean clipPath(Path p) { g.clip(p.p); return true; }
    private void go(Shape s, Paint p) {
        g.setPaint(p.shader != null ? p.shader.p : new java.awt.Color(p.colour, true));
        if (p.stroke) { g.setStroke(new BasicStroke(p.line, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND)); g.draw(s); } else g.fill(s);
    }
    public void drawText(String t, float x, float y, Paint p) {
        if (t.isEmpty()) return;
        Font f = p.font().deriveFont(java.util.Map.of(java.awt.font.TextAttribute.KERNING, java.awt.font.TextAttribute.KERNING_ON));
        g.setPaint(p.shader != null ? p.shader.p : new java.awt.Color(p.colour, true));
        g.fill(f.createGlyphVector(Paint.C, t).getOutline(x, y));
    }
    public void drawRect(float l, float t, float r, float b, Paint p) { go(new Rectangle2D.Float(l, t, r - l, b - t), p); }
    public void drawRoundRect(RectF r, float a, float b, Paint p) { go(new RoundRectangle2D.Float(r.l, r.t, r.r - r.l, r.b - r.t, a * 2, b * 2), p); }
    public void drawLine(float x, float y, float x2, float y2, Paint p) { go(new Line2D.Float(x, y, x2, y2), p); }
    public void drawArc(RectF r, float from, float sweep, boolean c, Paint p) { go(new Arc2D.Float(r.l, r.t, r.r - r.l, r.b - r.t, -from, -sweep, Arc2D.OPEN), p); }
    public void drawPath(Path q, Paint p) { go(q.p, p); }
    public void drawBitmap(Bitmap b, Rect from, RectF r, Paint p) {
        double k = Math.sqrt(Math.abs(g.getTransform().getDeterminant()));
        BufferedImage i = b.i; // (halved first, so small ones stay smooth)
        while (i.getWidth() > (r.r - r.l) * k * 2 && i.getWidth() > 8) { BufferedImage h = new BufferedImage(Math.max(1, i.getWidth() / 2), Math.max(1, i.getHeight() / 2), BufferedImage.TYPE_INT_ARGB_PRE); Graphics2D q = h.createGraphics(); q.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR); q.drawImage(i, 0, 0, h.getWidth(), h.getHeight(), null); q.dispose(); i = h; }
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        AffineTransform t = new AffineTransform(); t.translate(r.l, r.t); t.scale((r.r - r.l) / i.getWidth(), (r.b - r.t) / i.getHeight());
        g.drawImage(i, t, null);
    }
}
