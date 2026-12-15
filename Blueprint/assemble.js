/* Desk assembler.
   Builds every desk output from MASTER.md at the point of use.
   Runs unchanged in a web page (<script src>), a userscript (@require) and Node (require).
   No dependencies. The master is data; nothing here holds desk content. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BKPAssemble = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const BLOCK_RE = /^<!-- @block (.+?) -->$/;
  const END_LINE = '<!-- @end -->';
  const ROUTE_RE = /^<!-- @route (\S+) -->$/;

  function attrs(s) {
    const out = {};
    s.replace(/([\w.-]+)=("([^"]*)"|\S+)/g, (_, k, v, q) => { out[k] = q !== undefined ? q : v; return ''; });
    return out;
  }

  function parse(text) {
    text = String(text || '').replace(/^﻿/, '').replace(/\r\n/g, '\n');
    const m = text.match(/<!-- @meta\n([\s\S]*?)\n-->/);
    if (!m) throw new Error('Not a desk master: no @meta block');
    const meta = JSON.parse(m[1]);
    const lines = text.split('\n'), blocks = {}, order = [];
    for (let i = 0; i < lines.length; i++) {
      const b = lines[i].match(BLOCK_RE);
      if (!b) continue;
      const a = attrs(b[1]), body = [];
      if (!a.id) throw new Error('Block without id at line ' + (i + 1));
      if (blocks[a.id]) throw new Error('Duplicate block id: ' + a.id);
      let j = i + 1;
      while (j < lines.length && lines[j] !== END_LINE) {
        if (BLOCK_RE.test(lines[j])) throw new Error('Block ' + a.id + ' is not closed before line ' + (j + 1));
        body.push(lines[j]); j++;
      }
      if (j >= lines.length) throw new Error('Block ' + a.id + ' has no @end');
      blocks[a.id] = { id: a.id, attrs: a, lines: body };
      order.push(a.id);
      i = j;
    }
    return { meta, blocks, order, edition: meta.edition || '', revision: masterRevision(text) };
  }

  function resourceOf(master, block) {
    const p = block.attrs.part || '';
    return (master.meta.resources && master.meta.resources[p]) || p;
  }

  // Route table: built from @route markers (headings) and Directory YAML branches. Never typed.
  function routeEntries(master) {
    const heads = [], dirs = [];
    master.order.forEach(id => {
      const b = master.blocks[id], L = b.lines;
      for (let i = 0; i < L.length; i++) {
        const r = L[i].match(ROUTE_RE);
        if (r) {
          const h = (L[i + 1] || '').match(/^#{1,6}\s+(.+?)\s*$/);
          if (!h) throw new Error('@route ' + r[1] + ' is not followed by a heading');
          heads.push({ key: r[1], resource: resourceOf(master, b), heading: '"' + h[1] + '"', part: b.attrs.part });
        }
        if (L[i] === '```yaml' && L[i + 1] === 'directory:') {
          for (let j = i + 2; j < L.length && L[j] !== '```'; j++) {
            const k = L[j].match(/^  ([A-Za-z_]+):/);
            if (k) dirs.push({ key: 'directory.' + k[1], resource: resourceOf(master, b), heading: 'directory.' + k[1] });
          }
        }
      }
    });
    const bootRes = (master.meta.resources && master.meta.resources.boot) || 'boot';
    return [heads.filter(r => r.resource === bootRes), dirs, heads.filter(r => r.resource !== bootRes)];
  }

  function routesBlock(master) {
    const fmt = g => {
      const w = Math.max(27, ...g.map(r => r.key.length + 2));
      return g.map(r => '  ' + (r.key + ':').padEnd(w) + '{resource: ' + r.resource + ', heading: ' + r.heading + '}');
    };
    const groups = routeEntries(master).filter(g => g.length).map(fmt);
    return ['```yaml', 'routes:'].concat(...groups.map(g => g.concat(''))).concat('```');
  }

  // Standard skill frontmatter: name (lower case, digits, hyphens, max 64) and a
  // one-line description (max 1024, no angle brackets), with no blank lines.
  function frontmatter(master, name) {
    const d = master.meta.skills && master.meta.skills[name];
    if (d === undefined) throw new Error('No skill metadata for ' + name);
    if (!/^[a-z0-9-]{1,64}$/.test(name)) throw new Error('Invalid skill name: ' + name);
    const desc = String(d).replace(/\s+/g, ' ').trim();
    if (!desc) throw new Error('Empty description for ' + name);
    if (desc.length > 1024) throw new Error('Description over 1024 characters for ' + name);
    if (/[<>]/.test(desc)) throw new Error('Angle brackets in description for ' + name);
    // A plain YAML value cannot hold ': ' or ' #', or open with an indicator character;
    // such a description is written double-quoted (JSON strings are valid YAML).
    const plain = !/: | #|:$|^[-?:,\[\]{}#&*!|>'"%@`]/.test(desc);
    return ['---', 'name: ' + name, 'description: ' + (plain ? desc : JSON.stringify(desc)), '---'];
  }

  function blockLines(master, id) {
    const b = master.blocks[id];
    if (!b) throw new Error('Unknown block: ' + id);
    const out = [];
    b.lines.forEach(ln => {
      if (ROUTE_RE.test(ln)) return;
      if (ln === '<!-- @edition -->') return out.push('Edition: `' + master.edition + '`');
      if (ln === '<!-- @routes -->') return out.push(...routesBlock(master));
      out.push(ln);
    });
    return out;
  }

  // Real frontmatter only opens an installable skill file. Anywhere else (inside
  // blueprint.md, GUIDE, REFS or a custom document) a skill's name and description
  // go into one HTML comment, which no Markdown viewer renders, so a description is
  // never turned into a heading by the closing --- line.
  function componentMarker(master, name) {
    const fm = frontmatter(master, name);
    return ['<!-- skill: ' + name + ' | ' + (v => v.startsWith('"') ? JSON.parse(v) : v)(fm[2].slice('description: '.length)).replace(/--/g, '-') + ' -->'];
  }

  // Index generated from the document's own headings, in its own order: each top-level
  // coded heading (or the first coded heading after an uncoded top-level one) opens a line,
  // coded sub-headings and HARD INVARIANTS follow it, the Directory lists its branches, and
  // parts named in meta.index.elsewhere that the document leaves out get one closing line.
  function indexLines(master, name, lines) {
    const entries = [];
    let cur = null, fence = false, dirOpen = false;
    for (const ln of lines) {
      if (/^```/.test(ln)) {
        if (fence) { fence = false; dirOpen = false; continue; }
        fence = true; continue;
      }
      if (fence) {
        if (ln === 'directory:' && cur && cur.dir) dirOpen = true;
        const k = dirOpen && ln.match(/^  ([A-Za-z_]+):/);
        if (k) cur.items.push(k[1]);
        continue;
      }
      const h = ln.match(/^(#{1,3})\s+(.+?)\s*$/);
      if (!h) continue;
      const level = h[1].length, title = h[2], coded = /^\[[^\]]+\]/.test(title);
      if (title === 'DIRECTORY' && level === 1) { cur = { head: 'DIRECTORY', items: [], dir: true }; entries.push(cur); continue; }
      if (title === 'THAI PLACES' && level === 1) { cur = { head: 'THAI PLACES', items: [] }; entries.push(cur); cur = null; continue; }
      if (coded && (level === 1 || !cur || cur.dir)) { cur = { head: title, items: [] }; entries.push(cur); continue; }
      if (coded || (title === 'HARD INVARIANTS' && cur)) { if (cur) cur.items.push(title); continue; }
      if (level === 1) cur = null;
    }
    const out = entries.map(e => '- ' + e.head + (e.items.length ? (e.dir ? ': ' + e.items.join(', ') : ': ' + e.items.join('; ')) : ''));
    const blocks = master.meta.outputs[name].blocks, away = (master.meta.index && master.meta.index.elsewhere) || {};
    const missing = Object.keys(away).filter(id => !blocks.includes(id)).map(id => away[id]);
    if (missing.length) out.push('- Elsewhere: ' + missing.join('; '));
    return out;
  }

  function render(master, name, opts, skip, embedded) {
    const o = master.meta.outputs && master.meta.outputs[name];
    if (!o) throw new Error('Unknown output: ' + name);
    const out = [];
    o.blocks.forEach(sel => {
      if (skip && skip.has(sel)) return;
      if (sel.startsWith('@fm:') && opts && opts.bare) return;
      if (sel.startsWith('@fm:')) out.push(...(o.skill && !embedded && out.length === 0 ? frontmatter(master, sel.slice(4)) : componentMarker(master, sel.slice(4))));
      else if (sel === '@addendum') {
        const a = opts && opts.addendum;
        if (!a || !String(a).trim()) throw new Error('Addendum not supplied');
        out.push(...String(a).replace(/\r\n/g, '\n').replace(/\s+$/, '').split('\n'));
      } else if (sel.startsWith('@catch:')) {
        const t = master.meta.catchments && master.meta.catchments[sel.slice(7)];
        if (!t) throw new Error('No catchment text for ' + sel.slice(7));
        out.push(t);
      } else if (sel === '@catchments') {
        Object.entries(master.meta.catchments || {}).forEach(([n, t]) => out.push('', '## ' + n, '', 'Description: ' + String(master.meta.skills[n]).trim(), '', t));
      } else out.push(...blockLines(master, sel));
    });
    const at = out.indexOf('<!-- @index -->');
    if (at >= 0) out.splice(at, 1, ...indexLines(master, name, out));
    const body = out.join('\n').replace(/\s+$/, '') + '\n';
    if (embedded || o.blocks.every(sel => sel === '@addendum' || sel.startsWith('@fm:') || sel.startsWith('@catch:'))) return body;
    return withRevision(master, body);
  }

  function withRevision(master, body) {
    return body + '\nRevision: `' + master.revision + '`\n';
  }

  function file(master, name) { return master.meta.outputs[name].file; }

  function deployment(master, key, opts) {
    const d = master.meta.deployments && master.meta.deployments[key];
    if (!d) throw new Error('Unknown deployment: ' + key);
    const names = d.outputs || d.zips || [];
    // A deployment with "single" is one document: its outputs joined in the listed order.
    if (d.single) return [{ name: key, file: d.single, text: joined(master, names, opts) }];
    return names.map(n => ({ name: n, file: file(master, n), text: render(master, n, opts) }));
  }

  // Several outputs as one document. A block shared by more than one of them (House Essentials,
  // say) is kept once, at its last occurrence, so the document never repeats itself.
  function joined(master, names, opts) {
    const last = {};
    names.forEach((n, i) => master.meta.outputs[n].blocks.forEach(b => { if (!b.startsWith('@fm:')) last[b] = i; }));
    const body = names.map((n, i) => render(master, n, opts, new Set(Object.keys(last).filter(b => last[b] > i)), true)).join('\n');
    return withRevision(master, body);
  }

  // Single document from chosen custom units, always in the master's canonical unit order.
  function custom(master, picks, opts) {
    const want = new Set(picks.map(String));
    const units = master.meta.custom.filter(u => want.has(u[0]) || want.has(u[1]));
    if (!units.length) throw new Error('No units chosen');
    return joined(master, units.map(u => u[2]), opts);
  }

  // Plain standalone Directory copies for downloads and non-Markdown tools.
  // They are derived from the same master block as directory.md and are never
  // maintained as a second source.
  function directoryText(master) {
    const yaml = ['directory', 'directory.lists'].filter(id => master.blocks[id]).map((id, i) => {
      const lines = master.blocks[id].lines;
      const start = lines.indexOf('```yaml');
      const end = start < 0 ? -1 : lines.indexOf('```', start + 1);
      if (start < 0 || end < 0) throw new Error('Directory YAML fence is missing in ' + id);
      let body = lines.slice(start + 1, end);
      if (i > 0) { body = body.slice(body.indexOf('directory:') + 1); while (body.length && body[0] === '') body.shift(); body.unshift(''); }
      return body.join('\n');
    });
    if (!yaml.length) throw new Error('Directory block is missing');
    return '# ' + master.edition + '\n# Revision: ' + master.revision + '\n' + yaml.join('') + '\n';
  }

  function outputs(master) { return Object.keys(master.meta.outputs); }
  function deployments(master) { return Object.keys(master.meta.deployments); }

  // Deterministic, dependency-free ZIP writer. Skill ZIPs are assembled in
  // memory from the current master and never stored as generated authorities.
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // Six base-62 characters hold all 32 checksum bits. parse() supplies the
  // same BOM-free, LF text used to assemble, regardless of the delivery path.
  function masterRevision(text) {
    const digits = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let value = crc32(new TextEncoder().encode(text));
    let code = '';
    do {
      code = digits[value % digits.length] + code;
      value = Math.floor(value / digits.length);
    } while (value > 0);
    return code.padStart(6, '0');
  }

  // Folders are written as their own entries ("edit/") ahead of their files, and every
  // entry carries Unix permissions (files 644, folders 755) so it unpacks cleanly anywhere.
  function zip(files) {
    const enc = new TextEncoder(), local = [], central = [], entries = [], seen = new Set();
    let offset = 0, centralSize = 0;
    const put16 = (v, n, x) => { v.setUint16(n, x, true); };
    const put32 = (v, n, x) => { v.setUint32(n, x >>> 0, true); };
    files.forEach(f => {
      const parts = String(f.path).split('/');
      for (let i = 1; i < parts.length; i++) {
        const dir = parts.slice(0, i).join('/') + '/';
        if (!seen.has(dir)) { seen.add(dir); entries.push({ path: dir, dir: true }); }
      }
      entries.push(f);
    });
    entries.forEach(f => {
      const name = enc.encode(f.path);
      const data = f.dir ? new Uint8Array(0) : (f.bytes instanceof Uint8Array ? f.bytes : enc.encode(String(f.text || '')));
      const attr = f.dir ? (((0o40755 << 16) | 0x10) >>> 0) : ((0o100644 << 16) >>> 0);
      const crc = crc32(data), lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
      put32(lv, 0, 0x04034b50); put16(lv, 4, 20); put16(lv, 6, 0x0800); put16(lv, 8, 0);
      put16(lv, 10, 0); put16(lv, 12, 33); put32(lv, 14, crc); put32(lv, 18, data.length); put32(lv, 22, data.length);
      put16(lv, 26, name.length); put16(lv, 28, 0); lh.set(name, 30);
      local.push(lh, data);

      const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      put32(cv, 0, 0x02014b50); put16(cv, 4, (3 << 8) | 20); put16(cv, 6, 20); put16(cv, 8, 0x0800); put16(cv, 10, 0);
      put16(cv, 12, 0); put16(cv, 14, 33); put32(cv, 16, crc); put32(cv, 20, data.length); put32(cv, 24, data.length);
      put16(cv, 28, name.length); put16(cv, 30, 0); put16(cv, 32, 0); put16(cv, 34, 0); put16(cv, 36, 0);
      put32(cv, 38, attr); put32(cv, 42, offset); ch.set(name, 46); central.push(ch);
      offset += lh.length + data.length; centralSize += ch.length;
    });
    const end = new Uint8Array(22), ev = new DataView(end.buffer);
    put32(ev, 0, 0x06054b50); put16(ev, 4, 0); put16(ev, 6, 0); put16(ev, 8, entries.length); put16(ev, 10, entries.length);
    put32(ev, 12, centralSize); put32(ev, 16, offset); put16(ev, 20, 0);
    const parts = local.concat(central, end), size = parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(size);
    let at = 0; parts.forEach(p => { out.set(p, at); at += p.length; });
    return out;
  }

  // An installable skill's files, SKILL.md at the top level of its ZIP: SKILL.md plus any attachments the output declares in
  // "attach" ({ "references/x.md": "<output>" }), each rendered from its own output.
  // Attachments carry no frontmatter: only a SKILL.md names and describes a skill.
  function skillFiles(master, name, opts) {
    const o = master.meta.outputs && master.meta.outputs[name];
    if (!o || !o.skill) throw new Error('Output is not an installable skill: ' + name);
    const files = [{ path: 'SKILL.md', text: render(master, name, opts) }];
    Object.entries(o.attach || {}).forEach(([path, out]) => files.push({ path, text: render(master, out, Object.assign({}, opts, { bare: true })) }));
    return files;
  }

  function skillZip(master, name, opts) {
    const files = skillFiles(master, name, opts);
    return { file: master.meta.outputs[name].skill + '.zip', bytes: zip(files) };
  }

  // The set is a bundle of individual skill ZIPs: unpack it and upload each ZIP on its own,
  // since every skill uploader takes one skill (one folder with its SKILL.md) per ZIP.
  function skillSetZip(master, key, opts) {
    const d = master.meta.deployments && master.meta.deployments[key];
    if (!d || !Array.isArray(d.zips)) throw new Error('Deployment is not a skill ZIP set: ' + key);
    return { file: d.file || 'desk-skills.zip', bytes: zip(d.zips.map(name => { const z = skillZip(master, name, opts); return { path: z.file, bytes: z.bytes }; })) };
  }

  return { parse, render, deployment, custom, outputs, deployments, file, routeEntries, directoryText, skillZip, skillSetZip, zip, skillFiles, version: '1.7.1' };
});
