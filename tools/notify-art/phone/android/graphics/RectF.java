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

public final class RectF {
    final float l, t, r, b;
    public RectF(float l, float t, float r, float b) { this.l = l; this.t = t; this.r = r; this.b = b; }
}
