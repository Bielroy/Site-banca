package io.github.bielroy.central;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.speech.SpeechRecognizer;

/** Chamadas públicas do Android mais novas que o android.jar usado para compilar. Cada uma só roda na versão que a tem. */
final class Novo {
  static final String CANAL = "escuta";
  static final String NOTIFICAR = "android.permission.POST_NOTIFICATIONS";

  static Notification.Builder aviso(Context c) {
    if (Build.VERSION.SDK_INT < 26) return new Notification.Builder(c);
    try {
      Class<?> canal = Class.forName("android.app.NotificationChannel");
      Object n = canal.getConstructor(String.class, CharSequence.class, int.class).newInstance(CANAL, "Escuta em segundo plano", 2 /* baixa: sem som */);
      NotificationManager.class.getMethod("createNotificationChannel", canal).invoke(c.getSystemService(Context.NOTIFICATION_SERVICE), n);
      return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, CANAL);
    } catch (ReflectiveOperationException e) { throw new IllegalStateException(e); }
  }

  static void iniciar(Context c, Intent i) {
    if (Build.VERSION.SDK_INT < 26) { c.startService(i); return; }
    try { Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i); }
    catch (ReflectiveOperationException e) { throw new IllegalStateException(e); }
  }

  /** O celular reconhece fala sozinho, sem mandar o som para fora? */
  static boolean temNoAparelho(Context c) {
    if (Build.VERSION.SDK_INT < 31) return false;
    try { return (Boolean) SpeechRecognizer.class.getMethod("isOnDeviceRecognitionAvailable", Context.class).invoke(null, c); }
    catch (ReflectiveOperationException e) { return false; }
  }

  static SpeechRecognizer noAparelho(Context c) {
    try { return (SpeechRecognizer) SpeechRecognizer.class.getMethod("createOnDeviceSpeechRecognizer", Context.class).invoke(null, c); }
    catch (ReflectiveOperationException e) { return null; }
  }

  /** Pede ao Android para baixar o português do reconhecimento no aparelho. false = esta versão não tem como pedir. */
  static boolean baixarIdioma(SpeechRecognizer r, Intent i) {
    if (Build.VERSION.SDK_INT < 33 || r == null) return false;
    try { SpeechRecognizer.class.getMethod("triggerModelDownload", Intent.class).invoke(r, i); return true; }
    catch (ReflectiveOperationException e) { return false; }
  }
}
