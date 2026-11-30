/**
 * XML minimal sans dépendance, pour GPX et KML. Lecture tolérante : préfixes d'espace de noms
 * ignorés, seules les entités prédéfinies et numériques sont décodées (aucune entité externe).
 */
export interface XmlNode { name: string; attrs: Record<string, string>; children: XmlNode[]; text: string }

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
// Caractères interdits en XML 1.0 (contrôles, non-caractères, demi-codets isolés)
const FORBIDDEN = /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const MAX_DEPTH = 64;

export function escapeXml(value: string): string {
  return value.replace(FORBIDDEN, '').replace(/[&<>"'\r]/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : c === "'" ? '&apos;' : '&#13;');
}

export function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (all, e: string) => {
    if (e[0] !== '#') return ENTITIES[e] ?? all;
    const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)|</g;
const ATTR = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const local = (name: string) => name.slice(name.indexOf(':') + 1);

/** Renvoie un nœud racine virtuel ; une balise non fermée n'empêche pas la lecture du reste. */
export function parseXml(source: string): XmlNode {
  const root: XmlNode = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  for (const m of source.matchAll(TOKEN)) {
    const [, cdata, closing, tag, attrs, selfClosing, text] = m;
    const top = stack[stack.length - 1];
    if (cdata !== undefined) top.text += cdata;
    else if (text !== undefined) top.text += decodeXml(text);
    else if (tag === undefined) continue;
    else if (closing) {
      const at = stack.map((n) => n.name).lastIndexOf(local(tag));
      if (at > 0) stack.length = at;
    } else {
      const node: XmlNode = { name: local(tag), attrs: {}, children: [], text: '' };
      for (const a of attrs.matchAll(ATTR)) node.attrs[local(a[1])] = decodeXml(a[2] ?? a[3] ?? '');
      top.children.push(node);
      if (!selfClosing && stack.length < MAX_DEPTH) stack.push(node);
    }
  }
  return root;
}

export const child = (n: XmlNode | undefined, name: string) => n?.children.find((c) => c.name === name);
export const childText = (n: XmlNode | undefined, name: string) => child(n, name)?.text;

/** Tous les descendants portant ce nom, dans l'ordre du document. */
export function findAll(n: XmlNode, name: string, out: XmlNode[] = []): XmlNode[] {
  for (const c of n.children) {
    if (c.name === name) out.push(c);
    else findAll(c, name, out);
  }
  return out;
}
