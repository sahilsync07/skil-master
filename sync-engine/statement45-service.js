const fs = require('fs');
const path = require('path');

function extractCleanCity(ledger) {
  const addr = ledger.address || '';
  const name = ledger.name || '';
  const state = ledger.state || '';

  const cityMatch = addr.match(/City\/Town\/Village\s*:\s*([^,\n]+)/i);
  if (cityMatch && cityMatch[1].trim()) return cityMatch[1].trim();

  const knownCities = [
    'Rayagada', 'Malkangiri', 'Parvathipuram', 'Parvatipuram', 'Srikakulam', 'Sompeta',
    'Vizianagaram', 'Visakhapatnam', 'Rajamahendravaram', 'Rajahmundry', 'Nellore',
    'Anakapalli', 'Dhenkanal', 'Sarang', 'Jajpur Road', 'Jajpur',
    'Brajrajnagar', 'Jharsuguda', 'Nayagarh', 'Rajam', 'Kozhikode', 'Kolkata'
  ];
  for (const c of knownCities) {
    if (addr.toLowerCase().includes(c.toLowerCase()) || name.toLowerCase().includes(c.toLowerCase())) {
      if (c === 'Parvatipuram') return 'Parvathipuram';
      if (c === 'Rajamahendravaram') return 'Rajahmundry';
      return c;
    }
  }
  return state || 'Odisha';
}

function toCompactDate(d) {
  if (!d) return '';
  return String(d).replace(/-/g, '').slice(0, 8);
}

function toIsoDate(d) {
  const s = toCompactDate(d);
  if (s.length !== 8) return '';
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function getTodayIstIso() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function build45DayStatement(ledgersList, vouchersList, groupParent = 'Sundry Debtors', endIso = getTodayIstIso()) {
  const startIso = addDaysIso(endIso, -45);
  const parties = ledgersList.filter(l => l.parent === groupParent);

  const rows = parties.map(p => {
    const pLower = p.name.toLowerCase();
    const pVchs = vouchersList.filter(v =>
      (v.partyName && v.partyName.toLowerCase() === pLower) ||
      (v.ledgerEntries || []).some(le => le.ledgerName && le.ledgerName.toLowerCase() === pLower)
    ).sort((a, b) => toCompactDate(a.date).localeCompare(toCompactDate(b.date)));

    const rawBookOpen = Number(p.openingBalance) || 0;
    let preDr = rawBookOpen < 0 ? Math.abs(rawBookOpen) : 0;
    let preCr = rawBookOpen > 0 ? rawBookOpen : 0;

    const preBills = [];
    const windowBills = [];
    const windowPayments = [];

    for (const v of pVchs) {
      const iso = toIsoDate(v.date);
      const entries = (v.ledgerEntries || []).filter(
        le => le.ledgerName && le.ledgerName.toLowerCase() === pLower
      );

      let deltaDr = 0;
      if (entries.length > 0) {
        for (const le of entries) {
          if (le.rawAmount !== undefined) {
            deltaDr += -(Number(le.rawAmount) || 0);
          } else {
            const sign = le.isDeemedPositive ? 1 : -1;
            deltaDr += sign * Math.abs(Number(le.amount) || 0);
          }
        }
      } else {
        const amt = Number(v.amount) || 0;
        const isDr = v.voucherType === 'Sales' || v.voucherType === 'Payment' || v.voucherType === 'Debit Note';
        deltaDr = isDr ? amt : -amt;
      }

      const signedImpact = groupParent === 'Sundry Debtors' ? deltaDr : -deltaDr;

      const allOtherLedgers = (v.ledgerEntries || [])
        .filter(le => le.ledgerName && le.ledgerName.toLowerCase() !== pLower)
        .map(le => le.ledgerName);
      const hasUnionBank = allOtherLedgers.some(n => /union bank/i.test(n));
      const hasCash = allOtherLedgers.some(n => /^cash$/i.test(n.trim()) || /\bcash\b/i.test(n));
      const nar = v.narration || '';
      let modeHint = '';
      if (/upi/i.test(nar)) modeHint = 'UPI';
      else if (/rtgs/i.test(nar)) modeHint = 'RTGS';
      else if (/neft|imps/i.test(nar)) modeHint = 'NEFT';
      else if (/cash discount|cd/i.test(nar) && (v.voucherType || '').includes('Note')) modeHint = '5% CD';
      else if (hasCash) modeHint = 'Cash';
      else if (hasUnionBank) modeHint = 'Bank';

      const ctnMatch = nar.match(/(\d+)\s*(?:CTN|BOX|CS|CARTON)/i);
      const cartons = ctnMatch ? parseInt(ctnMatch[1], 10) : null;

      if (iso < startIso) {
        if (signedImpact > 0) {
          preDr += signedImpact;
          preBills.push({
            date: iso,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            originalAmount: Math.round(signedImpact * 100) / 100,
            remainingAmount: Math.round(signedImpact * 100) / 100,
            cartons
          });
        } else if (signedImpact < 0) {
          preCr += Math.abs(signedImpact);
        }
      } else if (iso <= endIso) {
        if (signedImpact > 0) {
          windowBills.push({
            date: iso,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            amount: Math.round(signedImpact * 100) / 100,
            cartons,
            narration: nar
          });
        } else if (signedImpact < 0) {
          windowPayments.push({
            date: iso,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            amount: Math.round(Math.abs(signedImpact) * 100) / 100,
            modeHint,
            narration: nar
          });
        }
      }
    }

    const preNetOpening = Math.round((preDr - preCr) * 100) / 100;

    let creditPool = preCr;
    for (const b of preBills) {
      if (creditPool <= 0) break;
      const alloc = Math.min(b.remainingAmount, creditPool);
      b.remainingAmount = Math.round((b.remainingAmount - alloc) * 100) / 100;
      creditPool = Math.round((creditPool - alloc) * 100) / 100;
    }

    const openingBills = preBills.filter(b => b.remainingAmount > 0.01);
    const billsTotal45d = Math.round(windowBills.reduce((s, b) => s + b.amount, 0) * 100) / 100;
    const paymentsTotal45d = Math.round(windowPayments.reduce((s, c) => s + c.amount, 0) * 100) / 100;
    const closingBalance = Math.round((preNetOpening + billsTotal45d - paymentsTotal45d) * 100) / 100;

    return {
      partyName: p.name,
      city: p.city || extractCleanCity(p),
      state: p.state || '',
      gstin: p.gstin || '',
      mobile: p.mobile || '',
      openingBalance: preNetOpening,
      openingBills,
      openingBillsSum: Math.round(openingBills.reduce((s, b) => s + b.remainingAmount, 0) * 100) / 100,
      bills45d: windowBills,
      billsTotal45d,
      payments45d: windowPayments,
      paymentsTotal45d,
      closingBalance
    };
  });

  rows.sort((a, b) => b.closingBalance - a.closingBalance);

  return {
    company: 'SKIL LIFESTYLE LLP',
    location: 'Rayagada, Odisha',
    group: groupParent,
    periodStartIso: startIso,
    periodEndIso: endIso,
    periodLabel: `${startIso.split('-').reverse().join('/')} to ${endIso.split('-').reverse().join('/')}`,
    durationDays: 45,
    generatedAt: new Date().toISOString(),
    rows
  };
}

function generateStatement45Files({ ledgers, vouchers, asOfDate = getTodayIstIso(), targetDirs = [] }) {
  const payload = {
    debtors: build45DayStatement(ledgers, vouchers, 'Sundry Debtors', asOfDate),
    creditors: build45DayStatement(ledgers, vouchers, 'Sundry Creditors', asOfDate)
  };
  const jsonStr = JSON.stringify(payload, null, 2);
  for (const dir of targetDirs) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'statement-45d.json'), jsonStr, 'utf8');
  }
  return payload;
}

module.exports = { build45DayStatement, generateStatement45Files, getTodayIstIso };
