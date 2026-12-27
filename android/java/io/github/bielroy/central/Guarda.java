package io.github.bielroy.central;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Guarda segredos cifrados com uma chave que mora no cofre do Android e não sai dele. */
final class Guarda {
  private static final String COFRE = "AndroidKeyStore", NOME = "central";
  static final String ACESSO = "acesso", SEGREDO = "segredo";

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("central", Context.MODE_PRIVATE); }

  static void por(Context c, String nome, String valor) throws Exception {
    Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
    x.init(Cipher.ENCRYPT_MODE, chave());
    x.updateAAD(nome.getBytes("UTF-8"));
    String iv = Base64.encodeToString(x.getIV(), Base64.NO_WRAP), d = Base64.encodeToString(x.doFinal(valor.getBytes("UTF-8")), Base64.NO_WRAP);
    prefs(c).edit().putString("cofre." + nome, iv + "." + d).apply();
  }

  /** null = não há, ou não abre mais (celular restaurado, chave apagada). */
  static String ler(Context c, String nome) {
    String[] p = prefs(c).getString("cofre." + nome, "").split("\\.");
    if (p.length != 2) return null;
    try {
      Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
      x.init(Cipher.DECRYPT_MODE, chave(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
      x.updateAAD(nome.getBytes("UTF-8"));
      return new String(x.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), "UTF-8");
    } catch (Exception e) { return null; }
  }

  static void apagar(Context c, String nome) { prefs(c).edit().remove("cofre." + nome).apply(); }

  private static synchronized SecretKey chave() throws Exception {
    KeyStore k = KeyStore.getInstance(COFRE);
    k.load(null);
    if (k.containsAlias(NOME)) return (SecretKey) k.getKey(NOME, null);
    KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, COFRE);
    g.init(new KeyGenParameterSpec.Builder(NOME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
    return g.generateKey();
  }
}
