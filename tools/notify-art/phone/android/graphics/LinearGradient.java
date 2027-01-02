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

public final class LinearGradient extends Shader {
    public LinearGradient(float x, float y, float x2, float y2, int a, int b, TileMode m) { p = new GradientPaint(x, y, new java.awt.Color(a, true), x2, y2, new java.awt.Color(b, true)); }
}
