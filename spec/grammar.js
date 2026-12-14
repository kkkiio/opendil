const { DIL_VOCABULARY } = require("../packages/core/src/vocabulary.ts");

const tags = Object.keys(DIL_VOCABULARY).filter((name) => {
  const entry = DIL_VOCABULARY[name];
  return !entry.syntheticOnly && entry.support !== "internal";
});

function element($, name) {
  const raw = { code: $._code, "code-block": $._code_block, CodeBlock: $._CodeBlock }[name];
  return seq(
    alias(`<${name}`, $.open_tag),
    repeat($.attribute),
    optional(/\s+/),
    choice(
      "/>",
      seq(
        ">",
        raw ? optional(alias(raw, $.raw_text)) : repeat($._child),
        alias(`</${name}`, $.close_tag),
        optional(/\s+/),
        ">",
      ),
    ),
  );
}

function flow($, node) {
  return choice(
    $.element,
    $.body_directive,
    $.interpolation,
    $.fence,
    $.inline_code,
    $.inline_math,
    $.quote,
    $.comment,
    $.link,
    $.autolink,
    node,
  );
}

function conditional($, node) {
  return seq(
    /\{#if\s+/,
    $.expression,
    "}",
    repeat(node),
    repeat(seq(/\{:else\s+if\s+/, $.expression, "}", repeat(node))),
    optional(seq(alias(/\{:else\s*\}/, $.otherwise), repeat(node))),
    /\{\/if\s*\}/,
  );
}

function loop($, node) {
  return seq(
    /\{#each\s+/,
    $.list_expression,
    /\s+as\s+/,
    $.binding,
    optional(seq(/\s*,\s*/, $.identifier)),
    optional(/\s+/),
    "}",
    repeat(node),
    /\{\/each\s*\}/,
  );
}

module.exports = grammar({
  name: "dil",
  extras: (_$) => [],
  externals: ($) => [
    $.expression,
    $.statements,
    $.list_expression,
    $.binding,
    $._code,
    $._code_block,
    $._CodeBlock,
    $.fence,
    $.inline_code,
    $.inline_math,
    $.quote,
    $._less_than,
    $._recovery,
  ],
  rules: {
    document: ($) => repeat($._node),
    _node: ($) => flow($, choice($.if_block, $.each_block, $.block_prose)),
    _child: ($) =>
      flow($, choice(alias($._inline_if, $.if_block), alias($._inline_each, $.each_block), $.inline_prose)),
    block_prose: ($) => $._text,
    inline_prose: ($) => $._text,
    _text: ($) => choice(/[^<{\n`$\\\x5b]+/, "\n", /\\./, "\\", "`", "$", "[", $._less_than),
    link: (_$) => /\[([^\x5b\]\\\n]|\\.)*\](\(([^()\\\n]|\\.|\([^()\n]*\))*\)|\[[^\]\n]*\])/,
    autolink: (_$) => /<([A-Za-z][A-Za-z0-9+.-]+:[^<>\s]*|[^<>\s@]+@[^<>\s@]+)>/,
    comment: (_$) => /<!--([^-]|-[^-]|--+[^>])*--+>/,
    element: ($) => choice(...tags.map((name) => element($, name))),
    attribute: ($) => seq($.attribute_name, optional(seq(/\s*=\s*/, choice($.string, $.interpolation)))),
    attribute_name: (_$) => /\s+[A-Za-z_$][A-Za-z0-9_$:-]*/,
    string: (_$) => choice(/"([^"\\]|\\[\s\S])*"/, /'([^'\\]|\\[\s\S])*'/),
    interpolation: ($) => seq("{", $.expression, "}"),
    body_directive: ($) => seq(/\{@body\s+/, $.statements, "}"),
    if_block: ($) => conditional($, $._node),
    each_block: ($) => loop($, $._node),
    _inline_if: ($) => conditional($, $._child),
    _inline_each: ($) => loop($, $._child),
    identifier: (_$) => /[A-Za-z_$][A-Za-z0-9_$]*/,
  },
});
