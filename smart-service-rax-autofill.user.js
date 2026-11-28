// ==UserScript==
// @name         Smart Service (RAX) Auto-Fill Helper
// @namespace    https://github.com/khachanon1
// @version      0.3.0
// @description  วางข้อความรวมๆ เพื่อแยกข้อมูลและกรอกฟอร์ม Smart Service (RAX) บนหน้า memo อัตโนมัติ
// @match        https://ecm.pclholding.com/share/page/memo*
// @downloadURL  https://raw.githubusercontent.com/khachanon1/smart-service-rax-autofill/main/smart-service-rax-autofill.user.js
// @updateURL    https://raw.githubusercontent.com/khachanon1/smart-service-rax-autofill/main/smart-service-rax-autofill.user.js
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  if (document.getElementById('rax-autofill-launcher')) return;

  // สามารถเพิ่ม id หรือ name ของช่องจริงลงใน selectors ได้เลยถ้าต้องการความแม่นยำ 100%
  // เช่น selectors: ['#prop_customerName', '[name="customerName"]']
  const FIELD_RULES = [
    { key: 'customerName', labels: ['customer name *', 'customer name'], selectors: [] },
    { key: 'customerNameRax', labels: ['customer name (rax)'], selectors: [] },
    { key: 'location', labels: ['location *', 'location'], isSelect: true, selectors: [] },
    { key: 'prospectSelect', labels: ['prospect (pre-sale) *', 'prospect (pre-sale)'], isSelect: true, selectors: [] },
    { key: 'prospectText', labels: ['prospect (pre-sale) *', 'prospect (pre-sale)'], inputIndex: 1, selectors: [] },
    { key: 'callBy', labels: ['call by *', 'call by'], selectors: [] },
    { key: 'callTel', labels: ['tel. no. *', 'call by'], matchGroup: 'call', selectors: [] },
    { key: 'contactChannel', labels: ['contact channels *', 'contact channels'], isSelect: true, selectors: [] },
    { key: 'responseHour', labels: ['response time hour/min'], inputIndex: 0, selectors: [] },
    { key: 'responseMin', labels: ['response time hour/min'], inputIndex: 1, selectors: [] },
    { key: 'contactName', labels: ['contact name'], selectors: [] },
    { key: 'contactTel', labels: ['contact name'], matchGroup: 'contact', selectors: [] },
    { key: 'customerType', labels: ['customer type'], isSelect: true, selectors: [] },
    { key: 'customerEmail', labels: ['customer email'], selectors: [] },
    { key: 'customerCcEmail', labels: ['customer cc email'], selectors: [] },
    { key: 'product', labels: ['product'], isSelect: true, selectors: [] },
    { key: 'model', labels: ['model'], selectors: [] },
    { key: 'serialNumber', labels: ['serial number'], selectors: [] },
    { key: 'warrantyExpired', labels: ['warranty expired'], selectors: [] },
    { key: 'jobDetail', labels: ['job detail *', 'job detail'], selectors: [] },
    { key: 'company', labels: ['company *', 'company'], isSelect: true, selectors: [] },
    { key: 'department', labels: ['department *', 'department'], isSelect: true, selectors: [] },
    { key: 'priority', labels: ['priority *', 'priority'], isSelect: true, selectors: [] },
    { key: 'issueDate', labels: ['issue date *', 'issue date'], selectors: [] },
    { key: 'issueHour', labels: ['hour/min *', 'issue date'], inputIndex: 0, selectors: [] },
    { key: 'issueMin', labels: ['hour/min *', 'issue date'], inputIndex: 1, selectors: [] },
    { key: 'assignTo', labels: ['assign to *', 'assign to'], isSelect: true, selectors: [] },
    { key: 'messageToAssignment', labels: ['message to assignment'], selectors: [] }
  ];

  function normalizeText(str) {
    return (str || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
  }

  // รวบรวม document หลัก และ document ใน iframe ที่เข้าถึงได้
  function getAccessibleDocuments() {
    const docs = [document];
    const iframes = Array.from(document.querySelectorAll('iframe'));

    for (const frame of iframes) {
      try {
        const frameDoc = frame.contentDocument || frame.contentWindow?.document;
        if (frameDoc && frameDoc.body) {
          docs.push(frameDoc);
        }
      } catch (_) {
        // ข้าม iframe ที่ติด cross-origin
      }
    }
    return docs;
  }

  function dispatchFormEvents(el) {
    if (!el) return;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function setInputValue(el, value) {
    if (!el || value === undefined || value === null || value === '') return false;
    el.focus();
    el.value = String(value);
    dispatchFormEvents(el);
    return true;
  }

  function setSelectValue(selectEl, targetValue) {
    if (!selectEl || !targetValue) return false;
    const normTarget = normalizeText(targetValue);
    const options = Array.from(selectEl.options || []);

    let matched = options.find(
      (opt) => normalizeText(opt.textContent) === normTarget || normalizeText(opt.value) === normTarget
    );

    if (!matched) {
      matched = options.find((opt) => {
        const txt = normalizeText(opt.textContent);
        const val = normalizeText(opt.value);
        return opt.value !== '' && (txt.includes(normTarget) || normTarget.includes(txt) || val.includes(normTarget));
      });
    }

    if (!matched) return false;
    selectEl.focus();
    selectEl.value = matched.value;
    dispatchFormEvents(selectEl);
    return true;
  }

  function findBySelectors(selectors = []) {
    if (!Array.isArray(selectors) || selectors.length === 0) return [];
    const docs = getAccessibleDocuments();
    const found = [];

    for (const doc of docs) {
      for (const sel of selectors) {
        try {
          const matches = Array.from(doc.querySelectorAll(sel)).filter(
            (el) => !el.closest('#rax-autofill-modal') && !el.disabled
          );
          found.push(...matches);
        } catch (_) {
          // ข้าม selector ที่ไม่ถูกต้อง
        }
      }
    }
    return found;
  }

  function findControlsNearLabel(labelText, isSelect = false) {
    const target = normalizeText(labelText);
    const docs = getAccessibleDocuments();
    const selector = isSelect
      ? 'select'
      : 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea';

    for (const doc of docs) {
      const candidates = Array.from(doc.querySelectorAll('td, th, label, span, div, p'));

      for (const cell of candidates) {
        const ownText = normalizeText(cell.innerText || cell.textContent);
        if (!ownText || ownText.length > 80) continue;

        if (ownText === target || ownText.startsWith(target)) {
          const row = cell.closest('tr') || cell.parentElement;
          if (!row) continue;

          const controls = Array.from(row.querySelectorAll(selector)).filter(
            (el) => !el.closest('#rax-autofill-modal') && !el.disabled
          );

          if (controls.length > 0) return controls;
        }
      }
    }
    return [];
  }

  function parseRawText(rawText) {
    const data = {};
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const keyAliases = [
      { key: 'customerName', aliases: ['customer', 'customer name', 'ลูกค้า', 'ชื่อลูกค้า', 'รพ.', 'โรงพยาบาล', 'บริษัท'] },
      { key: 'customerNameRax', aliases: ['customer (rax)', 'customer name (rax)', 'rax name'] },
      { key: 'location', aliases: ['location', 'site', 'สาขา', 'สถานที่'] },
      { key: 'prospectSelect', aliases: ['prospect', 'pre-sale', 'presale'] },
      { key: 'prospectText', aliases: ['prospect detail', 'pre-sale detail', 'project', 'โครงการ'] },
      { key: 'callBy', aliases: ['call by', 'ผู้แจ้ง', 'คนแจ้ง'] },
      { key: 'callTel', aliases: ['call tel', 'caller tel', 'เบอร์ผู้แจ้ง', 'โทรผู้แจ้ง'] },
      { key: 'contactChannel', aliases: ['contact channel', 'contact channels', 'channel', 'ช่องทาง', 'ช่องทางติดต่อ'] },
      { key: 'responseTime', aliases: ['response time', 'sla'] },
      { key: 'contactName', aliases: ['contact name', 'ผู้ติดต่อ', 'ชื่อผู้ติดต่อ'] },
      { key: 'contactTel', aliases: ['contact tel', 'เบอร์ติดต่อ', 'โทรติดต่อ'] },
      { key: 'customerType', aliases: ['customer type', 'ประเภทลูกค้า'] },
      { key: 'customerEmail', aliases: ['customer email', 'email', 'อีเมล'] },
      { key: 'customerCcEmail', aliases: ['cc email', 'cc'] },
      { key: 'product', aliases: ['product', 'ระบบ', 'สินค้า'] },
      { key: 'model', aliases: ['model', 'รุ่น'] },
      { key: 'serialNumber', aliases: ['serial', 'serial no', 'serial number', 's/n', 'sn'] },
      { key: 'warrantyExpired', aliases: ['warranty', 'warranty expired', 'หมดประกัน'] },
      { key: 'jobDetail', aliases: ['job detail', 'detail', 'อาการ', 'รายละเอียด', 'ปัญหา', 'issue'] },
      { key: 'company', aliases: ['company', 'บริษัทผู้ให้บริการ'] },
      { key: 'department', aliases: ['department', 'แผนก', 'dept'] },
      { key: 'priority', aliases: ['priority', 'ความเร่งด่วน', 'ความสำคัญ'] },
      { key: 'issueDate', aliases: ['issue date', 'วันที่แจ้ง', 'วันที่'] },
      { key: 'issueTime', aliases: ['issue time', 'เวลาแจ้ง', 'เวลา'] },
      { key: 'assignTo', aliases: ['assign to', 'assign', 'ผู้รับผิดชอบ', 'มอบหมาย'] },
      { key: 'messageToAssignment', aliases: ['message to assignment', 'assignment note', 'หมายเหตุถึงผู้รับงาน', 'note'] }
    ];

    let activeKey = null;

    for (const line of lines) {
      const sepMatch = line.match(/^([^:=]+?)\s*[:=]\s*(.+)$/);
      if (sepMatch) {
        const rawLabel = normalizeText(sepMatch[1]);
        const val = sepMatch[2].trim();

        const matchedAlias = keyAliases.find((item) =>
          item.aliases.some((alias) => rawLabel === alias || rawLabel.startsWith(alias + ' ') || alias.startsWith(rawLabel))
        );

        if (matchedAlias) {
          activeKey = matchedAlias.key;
          data[activeKey] = data[activeKey] ? `${data[activeKey]}\n${val}` : val;
          continue;
        }
      }

      if (activeKey === 'jobDetail' || activeKey === 'messageToAssignment') {
        data[activeKey] = `${data[activeKey]}\n${line}`;
      } else if (!data.jobDetail) {
        data.jobDetail = line;
        activeKey = 'jobDetail';
      } else {
        data.jobDetail = `${data.jobDetail}\n${line}`;
      }
    }

    if (!data.customerEmail) {
      const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      if (emailMatch) data.customerEmail = emailMatch[0];
    }

    const phones = rawText.match(/(?:\+66|0)\d[\d\s-]{7,11}/g) || [];
    if (!data.callTel && phones[0]) data.callTel = phones[0].trim();
    if (!data.contactTel && phones[1]) data.contactTel = phones[1].trim();

    if (data.responseTime) {
      const hm = data.responseTime.match(/(\d+)\s*(?::|h|hr|ชั่วโมง)?\s*(\d+)?/i);
      if (hm) {
        data.responseHour = hm[1] || '0';
        data.responseMin = hm[2] || '0';
      }
    }

    if (data.issueTime) {
      const tm = data.issueTime.match(/(\d{1,2})\s*[:.]\s*(\d{1,2})/);
      if (tm) {
        data.issueHour = String(Number(tm[1]));
        data.issueMin = String(Number(tm[2]));
      }
    }

    return data;
  }

  function applyParsedDataToForm(parsed) {
    const report = { filled: [], skipped: [] };

    for (const rule of FIELD_RULES) {
      const val = parsed[rule.key];
      if (!val) continue;

      let controls = findBySelectors(rule.selectors);
      if (controls.length === 0) {
        controls =
          findControlsNearLabel(rule.labels[0], Boolean(rule.isSelect)) ||
          (rule.labels[1] ? findControlsNearLabel(rule.labels[1], Boolean(rule.isSelect)) : []);
      }

      let targetEl = null;
      if (rule.matchGroup === 'call' || rule.matchGroup === 'contact') {
        const allInputsInRow = findControlsNearLabel(rule.labels[0], false);
        targetEl = allInputsInRow.length > 1 ? allInputsInRow[allInputsInRow.length - 1] : allInputsInRow[0];
      } else if (typeof rule.inputIndex === 'number') {
        targetEl = controls[rule.inputIndex];
      } else {
        targetEl = controls[0];
      }

      if (!targetEl) {
        report.skipped.push(rule.key);
        continue;
      }

      const ok = rule.isSelect ? setSelectValue(targetEl, val) : setInputValue(targetEl, val);
      if (ok) {
        report.filled.push(rule.key);
      } else {
        report.skipped.push(rule.key);
      }
    }

    return report;
  }

  const launcher = document.createElement('button');
  launcher.id = 'rax-autofill-launcher';
  launcher.textContent = 'RAX Auto-Fill';
  Object.assign(launcher.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '999999',
    padding: '10px 14px',
    borderRadius: '8px',
    border: 'none',
    background: '#1d4ed8',
    color: '#ffffff',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
  });

  const modal = document.createElement('div');
  modal.id = 'rax-autofill-modal';
  Object.assign(modal.style, {
    position: 'fixed',
    right: '16px',
    bottom: '64px',
    width: '400px',
    maxWidth: 'calc(100vw - 32px)',
    zIndex: '999999',
    background: '#ffffff',
    color: '#111827',
    border: '1px solid #d1d5db',
    borderRadius: '10px',
    padding: '14px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
    display: 'none',
    fontFamily: 'sans-serif',
    fontSize: '13px'
  });

  modal.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <strong>วางข้อความรวมๆ (Smart Service RAX)</strong>
      <button id="rax-close-btn" style="background:none;border:none;font-size:16px;cursor:pointer;">✕</button>
    </div>
    <textarea id="rax-raw-input" rows="8" placeholder="ตัวอย่าง:
Customer Name: บริษัท ตัวอย่าง จำกัด
Location: Khon Kaen
Call By: สมชาย
Tel: 0812345678
Contact Channel: Phone
Product: 360TechX TMS
Serial Number: SN-001
Priority: High
Job Detail: แจ้งปัญหาการส่งข้อมูลหน้างานล่าช้า" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #9ca3af;border-radius:6px;font-size:12px;"></textarea>
    <div style="display:flex;gap:8px;margin-top:8px;">
      <button id="rax-run-fill" style="flex:1;padding:8px;border:none;border-radius:6px;background:#16a34a;color:#fff;font-weight:600;cursor:pointer;">กรอกฟอร์มอัตโนมัติ</button>
      <button id="rax-clear-input" style="padding:8px 10px;border:1px solid #d1d5db;border-radius:6px;background:#f9fafb;cursor:pointer;">ล้าง</button>
    </div>
    <div id="rax-status" style="margin-top:8px;font-size:12px;color:#374151;line-height:1.4;"></div>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(modal);

  launcher.addEventListener('click', () => {
    modal.style.display = modal.style.display === 'none' ? 'block' : 'none';
  });

  modal.querySelector('#rax-close-btn').addEventListener('click', () => {
    modal.style.display = 'none';
  });

  modal.querySelector('#rax-clear-input').addEventListener('click', () => {
    modal.querySelector('#rax-raw-input').value = '';
    modal.querySelector('#rax-status').textContent = '';
  });

  modal.querySelector('#rax-run-fill').addEventListener('click', () => {
    const raw = modal.querySelector('#rax-raw-input').value;
    const parsed = parseRawText(raw);
    const result = applyParsedDataToForm(parsed);
    modal.querySelector('#rax-status').innerHTML =
      `<strong>กรอกสำเร็จ (${result.filled.length}):</strong> ${result.filled.join(', ') || '-'}<br>` +
      `<strong>ข้าม/หาไม่เจอ (${result.skipped.length}):</strong> ${result.skipped.join(', ') || '-'}`;
  });
})();
