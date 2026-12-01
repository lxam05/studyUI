// Claude sometimes writes maths as bare LaTeX, like P'_{v_i}[w,v_i], with no $...$
// around it, so it shows up as raw code. This wraps those words in $...$ so KaTeX
// renders them, leaving code and maths that is already wrapped alone.

// A "word" (no spaces) that is clearly LaTeX: has _{ or ^{, a \command,
// or a single-letter subscript like v_i or x_1.
const LATEX_WORD = /[^\s$`]*(?:[_^]\{|\\[a-zA-Z]+)[^\s$`]*|(?<![\w\\])[A-Za-z]'*_[A-Za-z0-9](?![\w{])/g;

function wrapPlain(text: string) {
  return text.replace(LATEX_WORD, (word) => {
    // Keep sentence punctuation outside the maths.
    const m = word.match(/^(.*?)([.,;:!?]*)$/)!;
    const body = m[1];
    if (!body) return word;
    // Brackets the word opened outside the maths, like "(P_{x})", stay outside.
    const lead = body.match(/^\(+/)?.[0] ?? "";
    let core = body.slice(lead.length);
    let trail = "";
    while (core.endsWith(")") && (core.match(/\(/g)?.length ?? 0) < (core.match(/\)/g)?.length ?? 0)) {
      trail = ")" + trail;
      core = core.slice(0, -1);
    }
    return `${lead}$${core}$${trail}${m[2]}`;
  });
}

export function fixMath(src: string) {
  // Split out code blocks, inline code and existing maths, and only touch the rest.
  return src
    .split(/(```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/)
    .map((part, i) => (i % 2 ? part : wrapPlain(part)))
    .join("");
}
