// ==UserScript==
// @name         Smart Service (RAX) Smart Drawer Auto-Fill
// @namespace    https://github.com/khachanon1
// @version      0.5.0
// @description  แถบดึงออกด้านข้างสำหรับแยกข้อมูล ตรวจทานก่อนกรอก และส่งค่าเข้าฟอร์ม Smart Service (RAX)
// @match        https://ecm.pclholding.com/share/page/memo*
// @downloadURL  https://raw.githubusercontent.com/khachanon1/smart-service-rax-autofill/main/smart-service-rax-autofill.user.js
// @updateURL    https://raw.githubusercontent.com/khachanon1/smart-service-rax-autofill/main/smart-service-rax-autofill.user.js
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  if (document.getElementById('rax-smart-drawer-root')) return;

  // จุดตั้งค่าตรงกลาง: แก้ id / name / label ได้ตรงนี้ที่เดียว
  const FORM_MAP = [
    { key: 'customerName', title: 'Customer Name', labels: ['customer name *', 'customer name'], selectors: [], type: 'input' },
    { key: 'customerNameRax', title: 'Customer Name (RAX)', labels: ['customer name (rax)'], selectors: [], type: 'input' },
    { key: 'location', title: 'Location', labels: ['location *', 'location'], selectors: [], type: 'select' },
    { key: 'prospectSelect', title: 'Prospect (Select)', labels: ['prospect (pre-sale) *', 'prospect (pre-sale)'], selectors: [], type: 'select' },
    { key: 'prospectText', title: 'Prospect (Detail)', labels: ['prospect (pre-sale) *', 'prospect (pre-sale)'], selectors: [], type: 'input', index: 1 },
    { key: 'callBy', title: 'Call By', labels: ['call by *', 'call by'], selectors: [], type: 'input', index: 0 },
    { key: 'callTel', title: 'Call Tel. No.', labels: ['call by *', 'tel. no. *'], selectors: [], type: 'input', lastInRow: true },
    { key: 'contactChannel', title: 'Contact Channel', labels: ['contact channels *', 'contact channels'], selectors: [], type: 'select' },
    { key: 'responseHour', title: 'Response Hr', labels: ['response time hour/min'], selectors: [], type: 'input', index: 0 },
    { key: 'responseMin', title: 'Response Min', labels: ['response time hour/min'], selectors: [], type: 'input', index: 1 },
    { key: 'contactName', title: 'Contact Name', labels: ['contact name'], selectors: [], type: 'input', index: 0 },
    { key: 'contactTel', title: 'Contact Tel. No.', labels: ['contact name'], selectors: [], type: 'input', lastInRow: true },
    { key: 'customerType', title: 'Customer Type', labels: ['customer type'], selectors: [], type: 'select' },
    { key: 'customerEmail', title: 'Customer Email', labels: ['customer email'], selectors: [], type: 'input' },
    { key: 'customerCcEmail', title: 'Customer CC Email', labels: ['customer cc email'], selectors: [], type: 'input' },
    { key: 'product', title: 'Product', labels: ['product'], selectors: [], type: 'select' },
    { key: 'model', title: 'Model', labels: ['model'], selectors: [], type: 'input' },
    { key: 'serialNumber', title: 'Serial Number', labels: ['serial number'], selectors: [], type: 'input' },
    { key: 'warrantyExpired', title: 'Warranty Expired', labels: ['warranty expired'], selectors: [], type: 'input' },
    { key: 'jobDetail', title: 'Job Detail', labels: ['job detail *', 'job detail'], selectors: [], type: 'input' },
    { key: 'company', title: 'Company', labels: ['company *', 'company'], selectors: [], type: 'select' },
    { key: 'department', title: 'Department', labels: ['department *', 'department'], selectors: [], type: 'select' },
    { key: 'priority', title: 'Priority', labels: ['priority *', 'priority'], selectors: [], type: 'select' },
    { key: 'issueDate', title: 'Issue Date', labels: ['issue date *', 'issue date'], selectors: [], type: 'input', index: 0 },
    { key: 'issueHour', title: 'Issue Hr', labels: ['hour/min *'], selectors: [], type: 'input', index: 0 },
    { key: 'issueMin', title: 'Issue Min', labels: ['hour/min *'], selectors: [], type: 'input', index: 1 },
    { key: 'assignTo', title: 'Assign To', labels: ['assign to *', 'assign to'], selectors: [], type: 'select' },
    { key: 'messageToAssignment', title: 'Message to Assignment', labels: ['message to assignment'], selectors: [], type: 'input' }
  ];

  const ALIASES = {
    customerName: ['customer name', 'customer', 'ลูกค้า', 'ชื่อลูกค้า', 'รพ.', 'โรงพยาบาล', 'บริษัท'],
    customerNameRax: ['customer name (rax)', 'customer (rax)', 'rax'],
    location: ['location', 'สาขา', 'สถานที่', 'site'],
    prospectSelect: ['prospect', 'pre-sale', 'presale'],
    prospectText: ['prospect detail', 'pre-sale detail', 'โครงการ', 'project'],
    callBy: ['call by', 'ผู้แจ้ง', 'คนแจ้ง'],
    callTel: ['call tel', 'caller tel', 'เบอร์ผู้แจ้ง', 'โทรผู้แจ้ง'],
    contactChannel: ['contact channels', 'contact channel', 'channel', 'ช่องทาง', 'ช่องทางติดต่อ'],
    responseTime: ['response time', 'sla'],
    contactName: ['contact name', 'ผู้ติดต่อ', 'ชื่อผู้ติดต่อ'],
    contactTel: ['contact tel', 'เบอร์ติดต่อ', 'โทรติดต่อ'],
    customerType: ['customer type', 'ประเภทลูกค้า'],
    customerEmail: ['customer email', 'email', 'อีเมล'],
    customerCcEmail: ['customer cc email', 'cc email', 'cc'],
    product: ['product', 'สินค้า', 'ระบบ'],
    model: ['model', 'รุ่น'],
    serialNumber: ['serial number', 'serial', 's/n', 'sn'],
    warrantyExpired: ['warranty expired', 'warranty', 'หมดประกัน'],
    jobDetail: ['job detail', 'detail', 'รายละเอียด', 'อาการ', 'ปัญหา', 'issue'],
    company: ['company', 'บริษัทผู้ให้บริการ'],
    department: ['department', 'แผนก', 'dept'],
    priority: ['priority', 'ความเร่งด่วน', 'ความสำคัญ'],
    issueDate: ['issue date', 'วันที่แจ้ง', 'วันที่'],
    issueTime: ['issue time', 'เวลาแจ้ง', 'เวลา'],
    assignTo: ['assign to', 'assign', 'ผู้รับผิดชอบ', 'มอบหมาย'],
    messageToAssignment: ['message to assignment', 'หมายเหตุถึงผู้รับงาน', 'หมายเหตุ', 'note']
  };

  function norm(v) {
    return (v || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function getDocs() {
    const list = [document];
    document.querySelectorAll('iframe').forEach((f) => {
      try {
        const d = f.contentDocument || f.contentWindow?.document;
        if (d && d.body) list.push(d);
      } catch (_) {}
    });
    return list;
  }

  function extractFields(raw) {
    const out = {};
    const lines = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    let current = null;

    for (const line of lines) {
      const match = line.match(/^([^:=]+?)\s*[:=]\s*(.+)$/);
      if (match) {
        const kNorm = norm(match[1]);
        const val = match[2].trim();
        const foundKey = Object.keys(ALIASES).find((key) =>
          ALIASES[key].some((alias) => kNorm === alias || kNorm.startsWith(alias + ' '))
        );
        if (foundKey) {
          current = foundKey;
          out[current] = out[current] ? `${out[current]}\n${val}` : val;
          continue;
        }
      }
      if (current === 'jobDetail' || current === 'messageToAssignment') {
        out[current] = `${out[current]}\n${line}`;
      } else if (!out.jobDetail) {
        out.jobDetail = line;
        current = 'jobDetail';
      } else {
        out.jobDetail = `${out.jobDetail}\n${line}`;
      }
    }

    if (!out.customerEmail) {
      const em = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      if (em) out.customerEmail = em[0];
    }

    const tels = raw.match(/(?:\+66|0)\d[\d\s-]{7,11}/g) || [];
    if (!out.callTel && tels[0]) out.callTel = tels[0].trim();
    if (!out.contactTel && tels[1]) out.contactTel = tels[1].trim();

    if (out.responseTime) {
      const m = out.responseTime.match(/(\d+)\s*(?::|h|hr|ชั่วโมง)?\s*(\d+)?/i);
      if (m) {
        out.responseHour = m[1] || '0';
        out.responseMin = m[2] || '0';
      }
    }

    if (out.issueTime) {
      const m = out.issueTime.match(/(\d{1,2})\s*[:.]\s*(\d{1,2})/);
      if (m) {
        out.issueHour = String(Number(m[1]));
        out.issueMin = String(Number(m[2]));
      }
    }

    return out;
  }

  function findTargetElement(item) {
    const docs = getDocs();

    for (const doc of docs) {
      for (const sel of item.selectors || []) {
        try {
          const el = doc.querySelector(sel);
          if (el && !el.closest('#rax-smart-drawer-root') && !el.disabled) return el;
        } catch (_) {}
      }
    }

    const selector =
      item.type === 'select'
        ? 'select'
        : 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea';

    for (const labelText of item.labels || []) {
      const target = norm(labelText);
      for (const doc of docs) {
        const nodes = Array.from(doc.querySelectorAll('td, th, label, span, div, p'));
        for (const node of nodes) {
          const txt = norm(node.innerText || node.textContent);
          if (!txt || txt.length > 80) continue;
          if (txt === target || txt.startsWith(target)) {
            const row = node.closest('tr') || node.parentElement;
            if (!row) continue;
            const controls = Array.from(row.querySelectorAll(selector)).filter(
              (el) => !el.closest('#rax-smart-drawer-root') && !el.disabled
            );
            if (!controls.length) continue;
            if (item.lastInRow) return controls[controls.length - 1];
            return controls[item.index ?? 0] || controls[0];
          }
        }
      }
    }
    return null;
  }

  function applyValueToElement(el, type, rawVal) {
    if (!el || rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
      return 'empty';
    }
    const valStr = String(rawVal).trim();

    if (type === 'select' || el.tagName === 'SELECT') {
      const target = norm(valStr);
      const opts = Array.from(el.options || []);
      const hit =
        opts.find((o) => norm(o.textContent) === target || norm(o.value) === target) ||
        opts.find((o) => {
          const t = norm(o.textContent);
          const v = norm(o.value);
          return o.value !== '' && (t.includes(target) || target.includes(t) || v.includes(target));
        });
      if (!hit) return 'no-option';
      el.focus();
      el.value = hit.value;
    } else {
      el.focus();
      el.value = valStr;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
    return 'filled';
  }

  // สร้างแถบดึงออกด้านข้าง (Dockable Side Drawer)
  const root = document.createElement('div');
  root.id = 'rax-smart-drawer-root';
  root.style.cssText = 'position:fixed;top:90px;right:0;z-index:999999;display:flex;align-items:flex-start;font-family:Tahoma,sans-serif;font-size:12px;';

  const toggleBtn = document.createElement('button');
  toggleBtn.textContent = 'RAX Helper';
  toggleBtn.style.cssText =
    'writing-mode:vertical-rl;padding:12px 6px;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-right:none;border-radius:8px 0 0 8px;cursor:pointer;font-weight:bold;';

  const panel = document.createElement('div');
  panel.style.cssText =
    'width:390px;max-height:80vh;overflow:auto;background:#f8fafc;color:#0f172a;border:1px solid #94a3b8;border-right:none;border-radius:0 0 0 8px;padding:10px;display:none;box-shadow:-6px 6px 20px rgba(0,0,0,0.22);';

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:6px;border-bottom:1px solid #cbd5e1;margin-bottom:8px;">
      <b>Smart Service (RAX) — แยกและกรอกฟอร์ม</b>
      <button id="rax-hide-panel" style="background:none;border:none;font-size:14px;cursor:pointer;">✕</button>
    </div>

    <textarea id="rax-bulk-text" rows="7" placeholder="วางข้อความรวมๆ ที่นี่ แล้วกด 'แยกดูค่า' ก่อนกดกรอกจริง..." style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #64748b;border-radius:4px;background:#fff;font-size:12px;"></textarea>

    <div style="display:flex;gap:6px;margin-top:8px;">
      <button id="rax-btn-preview" style="flex:1;padding:6px;background:#e2e8f0;border:1px solid #64748b;border-radius:4px;font-weight:bold;cursor:pointer;">1. แยกดูค่า</button>
      <button id="rax-btn-fill" style="flex:1;padding:6px;background:#15803d;color:#fff;border:1px solid #166534;border-radius:4px;font-weight:bold;cursor:pointer;">2. กรอกลงฟอร์ม</button>
      <button id="rax-btn-reset" style="padding:6px 8px;background:#fff;border:1px solid #cbd5e1;border-radius:4px;cursor:pointer;">ล้าง</button>
    </div>

    <div id="rax-preview-list" style="margin-top:8px;background:#fff;border:1px solid #cbd5e1;border-radius:4px;padding:6px;max-height:240px;overflow:auto;font-size:11px;">
      ยังไม่ได้แยกข้อมูล
    </div>
  `;

  root.appendChild(toggleBtn);
  root.appendChild(panel);
  document.body.appendChild(root);

  let latestExtracted = {};

  function renderPreview(data, statusMap = {}) {
    const box = panel.querySelector('#rax-preview-list');
    const rows = FORM_MAP.map((item) => {
      const val = data[item.key] || '';
      const st = statusMap[item.key] || (val ? 'ready' : '-');
      const badgeColor =
        st === 'filled' ? '#16a34a' : st === 'no-option' || st === 'not-found' ? '#dc2626' : val ? '#2563eb' : '#64748b';
      return `<div style="display:flex;justify-content:space-between;gap:6px;padding:3px 0;border-bottom:1px dashed #e2e8f0;">
        <span style="font-weight:bold;min-width:110px;">${item.title}</span>
        <span style="flex:1;word-break:break-word;">${val ? val.replace(/\n/g, ' / ') : '<i style="color:#94a3b8;">ว่าง</i>'}</span>
        <span style="color:${badgeColor};font-weight:bold;white-space:nowrap;">${st}</span>
      </div>`;
    }).join('');
    box.innerHTML = rows;
  }

  toggleBtn.addEventListener('click', () => {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  });

  panel.querySelector('#rax-hide-panel').addEventListener('click', () => {
    panel.style.display = 'none';
  });

  panel.querySelector('#rax-btn-preview').addEventListener('click', () => {
    latestExtracted = extractFields(panel.querySelector('#rax-bulk-text').value);
    renderPreview(latestExtracted);
  });

  panel.querySelector('#rax-btn-fill').addEventListener('click', () => {
    latestExtracted = extractFields(panel.querySelector('#rax-bulk-text').value);
    const statusMap = {};

    for (const item of FORM_MAP) {
      const val = latestExtracted[item.key];
      if (!val) {
        statusMap[item.key] = '-';
        continue;
      }
      const el = findTargetElement(item);
      if (!el) {
        statusMap[item.key] = 'not-found';
        continue;
      }
      statusMap[item.key] = applyValueToElement(el, item.type, val);
    }

    renderPreview(latestExtracted, statusMap);
  });

  panel.querySelector('#rax-btn-reset').addEventListener('click', () => {
    panel.querySelector('#rax-bulk-text').value = '';
    latestExtracted = {};
    panel.querySelector('#rax-preview-list').innerHTML = 'ล้างข้อมูลแล้ว';
  });
})();
