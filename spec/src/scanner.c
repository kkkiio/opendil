#include "tree_sitter/parser.h"
#include <string.h>

enum Token {
  EXPRESSION, STATEMENTS, LIST, BINDING,
  CODE, CODE_BLOCK, CODE_CAPS,
  FENCE, INLINE_CODE, MATH, QUOTE, LESS_THAN, RECOVERY
};

typedef TSLexer Lexer;

static int next(Lexer *l) {
  int c = l->lookahead;
  l->advance(l, false);
  return c;
}

static bool take(Lexer *l, int c) {
  if (l->lookahead != c) return false;
  next(l);
  return true;
}

static bool match(Lexer *l, const char *s) {
  while (*s) if (!take(l, *s++)) return false;
  return true;
}

static bool space(int c) {
  return c == ' ' || (c >= '\t' && c <= '\r');
}

static bool word(int c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
         c == '_' || c == '$' || c >= 128;
}

static bool digit(int c) { return c >= '0' && c <= '9'; }

static bool literal(Lexer *l, int delimiter) {
  bool group = false;
  while (!l->eof(l)) {
    int c = next(l);
    if (c == '\\') {
      if (l->eof(l)) return false;
      next(l);
    } else if (delimiter == '/' && c == '[') group = true;
    else if (delimiter == '/' && c == ']') group = false;
    else if (!group && c == delimiter) return true;
  }
  return false;
}

static bool prefix_keyword(const char *s) {
  const char *words[] = {"return", "throw", "case", "typeof", "void", "delete",
                         "new", "yield", "await", "in", "of", "instanceof"};
  for (unsigned i = 0; i < sizeof(words) / sizeof(*words); i++)
    if (!strcmp(words[i], s)) return true;
  return false;
}

static bool javascript(Lexer *l, enum Token token) {
  char stack[1024];
  unsigned depth = 0;
  bool operand = true, content = false;
  l->result_symbol = token;
  while (!l->eof(l)) {
    int c = l->lookahead;
    if (depth && stack[depth - 1] == '`') {
      next(l);
      if (c == '\\' && !l->eof(l)) next(l);
      else if (c == '`') { depth--; operand = false; }
      else if (c == '$' && take(l, '{')) {
        if (depth == sizeof(stack)) return false;
        stack[depth++] = '}';
        operand = true;
      }
      continue;
    }
    if (!content && (c == '#' || c == '@' || c == ':')) return false;
    if (!depth && c == '}') {
      l->mark_end(l);
      return content && token != LIST;
    }
    if (space(c)) {
      l->mark_end(l);
      while (space(l->lookahead)) next(l);
      if (!depth && token == LIST && content && match(l, "as") && space(l->lookahead)) return true;
      continue;
    }
    if (token == BINDING && !depth && !word(c) && c != '[' && c != '{') return false;
    content = true;
    next(l);
    if (word(c)) {
      char name[16] = {(char)c};
      unsigned n = 1;
      while (word(l->lookahead) || digit(l->lookahead)) {
        int ch = next(l);
        if (n < sizeof(name) - 1) name[n++] = (char)ch;
      }
      operand = prefix_keyword(name);
    } else if (c == '(' || c == '[' || c == '{' || c == '`') {
      if (depth == sizeof(stack)) return false;
      stack[depth++] = c == '(' ? ')' : c == '[' ? ']' : c == '{' ? '}' : '`';
      operand = true;
    } else if (c == ')' || c == ']' || c == '}') {
      if (!depth || stack[--depth] != c) return false;
      operand = false;
    } else if (c == '/' && take(l, '/')) {
      while (!l->eof(l) && l->lookahead != '\n') next(l);
    } else if (c == '/' && take(l, '*')) {
      for (;;) {
        if (l->eof(l)) return false;
        if (next(l) == '*' && take(l, '/')) break;
      }
    } else if (c == '"' || c == '\'' || (c == '/' && operand)) {
      if (!literal(l, c)) return false;
      operand = false;
    } else if ((c == '+' || c == '-') && take(l, c)) {
      continue;
    } else operand = !digit(c) && c != '.';
    if (token == BINDING && !depth) {
      l->mark_end(l);
      return true;
    }
  }
  return false;
}

static bool raw(Lexer *l, enum Token token) {
  const char *end = token == CODE ? "/code" : token == CODE_BLOCK ? "/code-block" : "/CodeBlock";
  bool content = false;
  l->result_symbol = token;
  while (!l->eof(l)) {
    l->mark_end(l);
    if (next(l) == '<' && match(l, end)) {
      while (space(l->lookahead)) next(l);
      if (l->lookahead == '>') return content;
    }
    content = true;
  }
  return false;
}

static unsigned run(Lexer *l, int c) {
  unsigned n = 0;
  while (take(l, c)) n++;
  return n;
}

static bool inline_code(Lexer *l, unsigned size) {
  l->result_symbol = INLINE_CODE;
  while (!l->eof(l)) {
    if (next(l) == '`' && 1 + run(l, '`') == size) return true;
  }
  return false;
}

static bool markdown(Lexer *l) {
  bool start = l->get_column(l) == 0;
  unsigned indent = 0;
  if (start) while (take(l, ' ') || take(l, '\t')) indent++;
  if (start && take(l, '>')) {
    while (!l->eof(l) && l->lookahead != '\n') next(l);
    l->result_symbol = QUOTE;
    return true;
  }
  if (indent > 3 || l->eof(l)) return false;
  int c = next(l);
  if (c == '<' && !indent) {
    l->result_symbol = LESS_THAN;
    return !word(l->lookahead) && l->lookahead != '/' && l->lookahead != '!';
  }
  if (c == '`' || c == '~') {
    unsigned size = 1 + run(l, c);
    if (start && size >= 3) {
      bool info = true;
      l->result_symbol = FENCE;
      while (!l->eof(l)) {
        while (!l->eof(l) && !take(l, '\n')) {
          if (info && c == '`' && l->lookahead == '`') return !indent && inline_code(l, size);
          next(l);
        }
        info = false;
        unsigned padding = 0;
        while (take(l, ' ') || take(l, '\t')) padding++;
        if (run(l, c) >= size && padding <= 3) {
          while (take(l, ' ') || take(l, '\t')) {}
          if (l->eof(l) || take(l, '\n')) return true;
        }
      }
    } else if (c == '`' && !indent) {
      return inline_code(l, size);
    }
  } else if (c == '$' || c == '\\') {
    bool display = start && take(l, c == '$' ? '$' : '[');
    if (!display && (indent || (c == '$' ? space(l->lookahead) || l->lookahead == '$' : !take(l, '(')))) return false;
    l->result_symbol = display ? FENCE : MATH;
    bool numeric = true, needs_operator = digit(l->lookahead), has_operator = false;
    int prev = 0;
    while (!l->eof(l)) {
      int ch = next(l);
      if (ch == c) {
        if (c == '\\' && take(l, display ? ']' : ')')) return true;
        if (c == '$' && !display) return prev && !space(prev) && !numeric && (!needs_operator || has_operator);
        if (c == '$' && take(l, '$')) return true;
      }
      if (!display && c == '$') {
        if (ch == '\n' || ch == '`' || (prev == '*' && ch == '*')) return false;
        if ((ch >= 0x3040 && ch <= 0x30ff) || (ch >= 0x3400 && ch <= 0x9fff) ||
            (ch >= 0xac00 && ch <= 0xd7af)) return false;
        if (!digit(ch) && ch != ',' && ch != '.') numeric = false;
        if (ch < 128 && strchr("\\^_=+*/{}<>", ch)) has_operator = true;
      }
      prev = ch;
    }
  }
  return false;
}

bool tree_sitter_dil_external_scanner_scan(void *state, Lexer *l, const bool *valid) {
  if (valid[RECOVERY]) return false;
  for (int i = EXPRESSION; i <= BINDING; i++)
    if (valid[i]) return javascript(l, i);
  for (int i = CODE; i <= CODE_CAPS; i++)
    if (valid[i]) return raw(l, i);
  return valid[FENCE] && markdown(l);
}

void *tree_sitter_dil_external_scanner_create(void) { return NULL; }
void tree_sitter_dil_external_scanner_destroy(void *state) {}
unsigned tree_sitter_dil_external_scanner_serialize(void *state, char *buffer) { return 0; }
void tree_sitter_dil_external_scanner_deserialize(void *state, const char *buffer, unsigned length) {}
