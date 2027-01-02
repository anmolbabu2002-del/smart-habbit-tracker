package com.anmoljha.ultradian;

import android.graphics.Bitmap;
import android.graphics.Typeface;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.File;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;

/** Draws notifications as the phone draws them (NotoRow itself): RowPreview <pictures> <font folder> <jobs> <out.png> <columns>.
 *  A job is a line: row, scene, head, sub, luck, done, total, streak, width, night, full, icon or -, label (tabs between) */
final class RowPreview {
    public static void main(String[] a) throws Exception {
        Map<String, Bitmap> seen = new HashMap<>();
        NotoRow.Art art = n -> seen.computeIfAbsent(n, k -> { for (String f : new String[] {k, "art_" + k + "_m"}) { File p = new File(a[0], f + ".png"); if (p.exists()) try { return new Bitmap(ImageIO.read(p)); } catch (Exception e) { throw new RuntimeException(e); } } return null; });
        Typeface black = new Typeface(Font.createFont(Font.TRUETYPE_FONT, new File(a[1], "nunito_black.ttf"))), bold = new Typeface(Font.createFont(Font.TRUETYPE_FONT, new File(a[1], "nunito_bold.ttf")));
        List<BufferedImage> out = new ArrayList<>(); List<String> names = new ArrayList<>(); List<Boolean> dark = new ArrayList<>();
        int k = 2;
        for (String l : Files.readAllLines(new File(a[2]).toPath())) {
            if (l.isEmpty()) continue;
            String[] v = l.split("\t", -1);
            NotoRow.In in = new NotoRow.In();
            in.row = v[0]; in.scene = v[1]; in.head = v[2]; in.sub = v[3]; in.luck = Integer.parseInt(v[4]); in.done = Integer.parseInt(v[5]); in.total = Integer.parseInt(v[6]); in.streak = Integer.parseInt(v[7]);
            in.wide = Float.parseFloat(v[8]); in.night = v[9].equals("1"); in.full = v[10].equals("1"); in.k = k; in.art = art; in.heavy = black; in.medium = bold; in.weekday = 7; in.date = 12;
            if (!v[11].equals("-")) in.icon = art.get(v[11]);
            boolean clock = v[0].startsWith("clock"); if (clock) { in.open = in.total - in.done; in.left = .62f + .1f * (in.luck % 4); }
            in.big = a.length > 5;
            NotoRow r = new NotoRow(in);
            if (in.big) { BufferedImage i = new BufferedImage(330 * k, 146 * k, BufferedImage.TYPE_INT_RGB); Graphics2D g = i.createGraphics(); g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON); g.setColor(new Color(0xC9CCD3)); g.fillRect(0, 0, 999, 999); g.setColor(new Color(in.night ? 0x1B2029 : 0xFFFFFF)); g.fillRoundRect(9 * k, 9 * k, 312 * k, 128 * k, 44, 44); g.drawImage(r.art.i, 9 * k, 9 * k, null); g.drawImage(r.still.i, 9 * k, 9 * k, null);
                float[] c = NotoRow.clockAt(v[0], true); g.setColor(new Color(in.night ? 0xF1F4FA : 0x1D2433)); g.setFont(new Font("SansSerif", Font.BOLD, 10).deriveFont(c[2] * k * .97f)); g.drawString("18:42", (9 + c[0]) * k, (9 + c[1] + c[2] * .36f) * k); out.add(i); names.add(v[12]); dark.add(in.night); continue; }
            int W = (int) ((in.wide + 98) * k), H = 78 * k;
            BufferedImage i = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = i.createGraphics(); g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setColor(new Color(in.night ? 0x000000 : 0xC9CCD3)); g.fillRect(0, 0, W, H);
            g.setColor(new Color(in.full ? NotoRow.box(false, in.night) : in.night ? 0x22252C : 0xFCFCFC)); g.fillRoundRect(3 * k, 2 * k, W - 6 * k, H - 4 * k, 48 * k, 48 * k);
            g.setColor(new Color(0x1CB0F6)); g.fillOval(16 * k, 27 * k, 24 * k, 24 * k); g.setColor(new Color(in.night ? 0x3A3F4A : 0xE8EAEF)); g.fillOval(W - 40 * k, 27 * k, 24 * k, 24 * k);
            g.drawImage(r.art.i, 52 * k, 15 * k, null); g.drawImage(r.still.i, 52 * k, 15 * k, null);
            if (clock) { float[] c = NotoRow.clockAt(v[0], false); g.setColor(new Color(in.night ? 0xF1F4FA : 0x1D2433)); g.setFont(new Font("SansSerif", Font.BOLD, 10).deriveFont(c[2] * k * .97f)); g.drawString("18:42", (52 + c[0]) * k, (15 + c[1] + c[2] * .36f) * k); }
            out.add(i); names.add(v[12]); dark.add(in.night);
        }
        int cols = Integer.parseInt(a[4]), w = 0, h = (a.length > 5 ? 146 : 78) * k + (names.get(0).isEmpty() ? 0 : 20);
        for (BufferedImage i : out) w = Math.max(w, i.getWidth());
        BufferedImage all = new BufferedImage(w * cols, h * ((out.size() + cols - 1) / cols), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = all.createGraphics(); g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setColor(new Color(dark.get(0) ? 0x000000 : 0xC9CCD3)); g.fillRect(0, 0, all.getWidth(), all.getHeight()); g.setColor(new Color(0x7A8296)); g.setFont(new Font("SansSerif", Font.PLAIN, 15));
        for (int i = 0; i < out.size(); i++) { g.drawImage(out.get(i), i % cols * w, i / cols * h, null); g.drawString(names.get(i), i % cols * w + 40, i / cols * h + 78 * k + 13); }
        ImageIO.write(all, "png", new File(a[3]));
    }
}
