package io.github.bielroy.central;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * O que fazer com cada frase ouvida: a mesma regra de web/escuta.js, comum/entender.js e comum/encerrar.js, sem nada de Android.
 * testes/escuta-android.test.js compila esta classe e compara com a versão do navegador. Mudou lá, mude aqui.
 */
final class Conversa {
  static final int NADA = 0, CHAMOU = 1, PEDIDO = 2, FIM = 3;

  private static final String VERBO = "\\b(desliga\\w*|desligue|liga|ligar|ligue|apaga\\w*|apague|acend\\w+|bota\\w*|bote|coloca\\w*|coloque|poe|ponha|aumenta\\w*|aumente|abaixa\\w*|abaixe|diminu\\w+|sobe|baixa|abre|abrir|abra|toca|tocar|toque|pausa\\w*|pause|muda\\w*|mude|deixa|mostra\\w*|mostre|silencia\\w*|projet\\w+|exib\\w+|tira|tirar|tire)\\b";
  private static final Pattern ORDEM = Pattern.compile("^(nao )?(" + VERBO + "|para |parar |grava|desativa|informa|quanto|quando|cancela)");
  private static final String DESPEDIDA = "(?:(?:muito |ok |ta bom |ta |nao |mas )?(?:obrigad[oa]|obrigadinh[oa]|brigad[oa]|valeu)(?: mesmo| por tudo| viu)?|(?:e |era |por enquanto e |por hoje e |ta bom e )?(?:so isso|isso e tudo|so)(?: mesmo)?(?: por (?:hoje|agora|enquanto))?|(?:ja |agora )?pode parar(?: de (?:ouvir|escutar))?|para de (?:me )?(?:ouvir|escutar)|(?:nao )?(?:quero |preciso de |precisa de )?mais nada|nada mais|pode (?:ir|descansar|dispensar)|encerra(?:r)?(?: a)? conversa|tchau|ate (?:mais|logo|depois))";
  private static final Pattern TUDO = Pattern.compile("^(?:" + DESPEDIDA + "(?: e | )?)+$");
  private static final String[] JARVIS = {"jarvez", "djarves", "jarvas", "charvis", "jarbis", "jarvys", "javes"};

  /** O pedido da última frase que devolveu PEDIDO. */
  String pedido = "";
  private String nome;
  private long janela, ate;

  Conversa(String nome, long janela) { usar(nome, janela); }
  void usar(String nome, long janela) { this.nome = nome == null || nome.trim().isEmpty() ? "Jarvis" : nome; this.janela = janela; }

  /** A próxima frase vale sem o nome, até o silêncio passar do tempo. */
  void abrir(long agora) { ate = agora + janela; }
  void fechar() { ate = 0; }
  boolean aberta(long agora) { return ate > agora; }
  /** Está no meio de uma frase: não corta. */
  void falando(long agora) { if (aberta(agora)) ate = Math.max(ate, agora + 2500); }
  /** Quanto falta para o silêncio encerrar; 0 se já deu; -1 se não há conversa aberta. */
  long falta(long agora) { return ate == 0 ? -1 : Math.max(0, ate - agora); }

  int ouviu(String frase, long agora) {
    String resto = depoisDoNome(frase, nome);
    if (resto == null && !aberta(agora)) return NADA;
    String t = resto == null ? frase.trim() : resto;
    if (t.isEmpty()) { if (resto == null) return NADA; abrir(agora); return CHAMOU; }
    fechar();
    if (encerra(t, nome)) return FIM;
    pedido = t;
    return PEDIDO;
  }

  static String limpar(String t) {
    return Normalizer.normalize(t.toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("[\\u0300-\\u036f]", "")
        .replaceAll("[!?;:\"\u201c\u201d]", " ").replaceAll("\\.{2,}|\u2026", ", ").replaceAll("\\.(?!\\d)", " ").replaceAll("\\s+", " ").trim();
  }

  /** Tira o nome: "ô Jarvis, liga a TV" vira "liga a tv". null = não chamaram. */
  static String depoisDoNome(String frase, String nome) {
    String[] w = palavras(limpar(frase).replaceAll(",(?!\\d)", " ")), n = limpar(nome).split("[\\s-]+");
    String alvo = String.join("", n);
    for (int i = 0; i < w.length; i++) for (int k = 1; k <= n.length && i + k <= w.length; k++) {
      String x = String.join("", Arrays.copyOfRange(w, i, i + k)).replace("-", "");
      if (!quase(x, alvo) && !("jarvis".equals(alvo) && Arrays.asList(JARVIS).contains(x))) continue;
      String antes = String.join(" ", Arrays.copyOfRange(w, 0, i)), resto = String.join(" ", Arrays.copyOfRange(w, i + k, w.length));
      return !resto.isEmpty() ? resto : ORDEM.matcher(antes).find() ? antes : "";
    }
    return null;
  }

  static boolean encerra(String frase, String nome) {
    String n = limpar(nome).replaceAll("[^a-z0-9 ]", ""), t = limpar(frase).replaceAll("[,.!]", " ").replaceAll("\\s+", " ").trim();
    if (!n.isEmpty()) t = t.replaceAll("^" + n + " | " + n + "$", "").trim();
    return !t.isEmpty() && !t.equals("so") && TUDO.matcher(t).find();
  }

  private static String[] palavras(String t) { t = t.trim(); return t.isEmpty() ? new String[0] : t.split("\\s+"); }

  /** Igual, ou com uma letra de diferença. */
  private static boolean quase(String a, String b) {
    if (a.equals(b)) return true;
    if (Math.abs(a.length() - b.length()) > 1 || Math.min(a.length(), b.length()) < 5) return false;
    int i = 0;
    while (i < a.length() && i < b.length() && a.charAt(i) == b.charAt(i)) i++;
    String x = a.substring(i), y = b.substring(i), x1 = x.isEmpty() ? "" : x.substring(1), y1 = y.isEmpty() ? "" : y.substring(1);
    return x1.equals(y1) || x1.equals(y) || x.equals(y1);
  }
}
