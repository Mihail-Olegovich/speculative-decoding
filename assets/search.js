// Match the original string so that highlighting also works with non-breaking hyphens.
export function queryPattern(text) {
  const sources = text.trim().toLowerCase().replace(/ё/g, 'е')
    .replace(/(eagle|dflash)[\s‐‑–—-]*(\d)/gu, '$1-$2')
    .replace(/(\d)\s*[кk]/gu, '$1k')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/(\d)k/gu, '$1\\s*[кk]')
    .replace(/[\s‐‑–—-]+/g, '[\\s‐‑–—-]+')
    .replace(/к[еэ]ш|е/gu, token=>token==='е'?'[её]':'к[еэ]ш');
  return new RegExp(sources, 'iu');
}

const topics = new Map([
  ['/practice/#decision', /^(?:окупаемост[ьи]|окупится|окупать|roi)$/iu],
  ['/practice/#cache', /^(?:к[эе]ш|объ[её]м к[эе]ша)$/iu]
]);

export function searchBook(index, input) {
  const query = input.trim();
  const pattern = queryPattern(query);
  const hits = [];
  function consider(label, url, context, text, isChapter) {
    if (!query) {
      if (isChapter) hits.push({label,url,context});
      return;
    }
    const match = pattern.exec(label);
    const topic = topics.get(url)?.test(query);
    const bodyMatch = match ? null : pattern.exec(text);
    if (!match && !topic && !bodyMatch) return;
    const rank = match ? (match[0].length === label.length ? 0 : match.index === 0 ? 1 : 2)
      : topic ? 3 : isChapter ? 5 : 4;
    let excerpt = '';
    if (bodyMatch) {
      const start = Math.max(0,bodyMatch.index - 41);
      const end = bodyMatch.index + bodyMatch[0].length + 64;
      excerpt = (start ? '…' : '') + text.slice(start,end) + (end < text.length ? '…' : '');
    }
    const highlight = topic && !match && !excerpt ? /окупится|скрытые состояния/iu : pattern;
    hits.push({label,url,context,excerpt,highlight,rank});
  }
  for(const [,title,href,sections,intro] of index){
    consider(title, href, 'Глава', intro, true);
    for(const [url,name,body] of sections) consider(name,url,title,body,false);
  }
  return hits.sort((a,b)=>a.rank-b.rank);
}
