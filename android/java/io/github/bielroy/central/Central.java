package io.github.bielroy.central;

import android.net.Uri;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Fala com a central. Só https, ou http com a central deste mesmo celular (Termux). */
final class Central {
  /** A central disse que este acesso não vale mais. */
  static final class SemAcesso extends IOException { SemAcesso(String m) { super(m); } }

  /** A central respondeu que não: a mensagem é dela, e pode ser dita. */
  static final class Recusou extends IOException { Recusou(String m) { super(m); } }

  static boolean vale(Uri u) {
    if (u == null || u.getHost() == null || u.getHost().isEmpty() || u.getUserInfo() != null) return false;
    return "https".equals(u.getScheme()) || ("http".equals(u.getScheme()) && "localhost".equals(u.getHost()));
  }

  static JSONObject pedir(String endereco, String rota, JSONObject corpo, String acesso, int prazo) throws IOException {
    try { return new JSONObject(new String(mandar(endereco, rota, corpo, acesso, 8000, prazo, 262144), "UTF-8")); }
    catch (org.json.JSONException x) { return new JSONObject(); }
  }

  /** O áudio de uma resposta que a central acabou de dar a este acesso. Fica só na memória. */
  static byte[] som(String endereco, String fala, int parte, String acesso, int prazo) throws IOException {
    try { return mandar(endereco, "/api/escuta/falar", new JSONObject().put("fala", fala).put("parte", parte), acesso, prazo, prazo, 3000000); }
    catch (org.json.JSONException x) { throw new IOException(x); }
  }

  private static byte[] mandar(String endereco, String rota, JSONObject corpo, String acesso, int conectar, int prazo, int maximo) throws IOException {
    if (!vale(Uri.parse(endereco))) throw new IOException("Endereço inválido.");
    HttpURLConnection c = (HttpURLConnection) new URL(endereco + rota).openConnection();
    try {
      c.setInstanceFollowRedirects(false); // o acesso não segue para outro endereço
      c.setConnectTimeout(conectar);
      c.setReadTimeout(prazo);
      c.setRequestMethod("POST");
      c.setDoOutput(true);
      c.setRequestProperty("content-type", "application/json");
      if (acesso != null) c.setRequestProperty("authorization", "Bearer " + acesso);
      c.getOutputStream().write(corpo.toString().getBytes("UTF-8"));
      int st = c.getResponseCode();
      if (st == 200) return ler(c.getInputStream(), maximo);
      String dito = "";
      try { dito = new JSONObject(new String(ler(c.getErrorStream(), 65536), "UTF-8")).optString("erro"); } catch (org.json.JSONException x) { /* não foi a central que respondeu */ }
      if (st == 401) throw new SemAcesso(dito.isEmpty() ? "Acesso apagado." : dito);
      if (!dito.isEmpty()) throw new Recusou(dito);
      throw new IOException("A central não respondeu direito.");
    } finally { c.disconnect(); }
  }

  private static byte[] ler(InputStream e, int maximo) throws IOException {
    ByteArrayOutputStream s = new ByteArrayOutputStream();
    if (e == null) return s.toByteArray();
    byte[] b = new byte[8192];
    for (int n; (n = e.read(b)) > 0; ) { s.write(b, 0, n); if (s.size() > maximo) throw new IOException("Resposta grande demais."); }
    return s.toByteArray();
  }
}
