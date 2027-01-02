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

public final class Path {
    public enum Direction { CW }
    final Path2D.Float p = new Path2D.Float();
    public void moveTo(float x, float y) { p.moveTo(x, y); }
    public void lineTo(float x, float y) { p.lineTo(x, y); }
    public void quadTo(float x, float y, float x2, float y2) { p.quadTo(x, y, x2, y2); }
    public void close() { p.closePath(); }
    public void addRoundRect(RectF r, float a, float b, Direction d) { p.append(new RoundRectangle2D.Float(r.l, r.t, r.r - r.l, r.b - r.t, a * 2, b * 2), false); }
}
