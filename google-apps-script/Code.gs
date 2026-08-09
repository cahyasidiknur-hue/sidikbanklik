/**
 * ============================================================
 * SIDIKBank Google Sheets Logger
 * Version 8.1 - Web App / Standalone safe
 * ============================================================
 *
 * IMPORTANT:
 * This script is deployed as a Google Apps Script Web App.
 *
 * Before deploying:
 * 1. Open Project Settings -> Script Properties
 * 2. Add:
 *      SPREADSHEET_ID = <your Google Spreadsheet ID>
 *
 * Example URL:
 * https://docs.google.com/spreadsheets/d/1AbCdEf.../edit
 * Spreadsheet ID = 1AbCdEf...
 *
 * The previous error:
 *   Cannot read properties of null (reading 'getSheetByName')
 *
 * happened because getActiveSpreadsheet() can return null when
 * Apps Script is executed as a Web App. This version uses
 * SpreadsheetApp.openById() instead.
 * ============================================================
 */

const DEFAULT_TIMEZONE = 'Asia/Jakarta';

const SHEET_HEADERS = {
  TRANSFER: [
    'timestamp',
    'reference',
    'status',
    'fromAccount',
    'toAccount',
    'amount',
    'balance',
    'fee',
    'description',
    'transferType',
    'bankCode',
    'method',
    'event'
  ],
  QRIS: [
    'timestamp',
    'reference',
    'status',
    'fromAccount',
    'toAccount',
    'amount',
    'balance',
    'fee',
    'description',
    'merchantName',
    'method',
    'event'
  ],
  LOGIN: [
    'timestamp',
    'status',
    'userId',
    'username',
    'accountNumber',
    'deviceId',
    'ipAddress',
    'message',
    'event'
  ],
  REGISTRASI: [
    'timestamp',
    'reference',
    'status',
    'userId',
    'username',
    'accountNumber',
    'message',
    'event'
  ],
  MUTASI: [
    'timestamp',
    'reference',
    'type',
    'status',
    'fromAccount',
    'toAccount',
    'amount',
    'balance',
    'fee',
    'description',
    'method',
    'event'
  ]
};

function doGet() {
  return jsonResponse({
    success: true,
    service: 'SIDIKBank Google Sheets Logger',
    version: '8.1',
    status: 'online',
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  try {
    const payload = parseRequest(e);

    const rawEvent = String(
      payload.event || payload.type || 'MUTASI'
    ).trim().toUpperCase();

    const event = normalizeEvent(rawEvent);
    const sheet = getOrCreateSheet(event);
    const row = buildRow(event, payload);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);

    try {
      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse({
      success: true,
      event: event,
      sheet: sheet.getName(),
      reference: payload.reference || '',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error(error && error.stack ? error.stack : error);

    return jsonResponse({
      success: false,
      error: String(error && error.message ? error.message : error),
      timestamp: new Date().toISOString()
    });
  }
}

function parseRequest(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return {};
  }

  const text = String(e.postData.contents).trim();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error('Invalid JSON payload: ' + error.message);
  }
}

function normalizeEvent(event) {
  if (event === 'DEPOSIT' || event === 'WITHDRAW') {
    return 'MUTASI';
  }

  if (Object.prototype.hasOwnProperty.call(SHEET_HEADERS, event)) {
    return event;
  }

  return 'MUTASI';
}

/**
 * FIX FOR:
 * TypeError: Cannot read properties of null (reading 'getSheetByName')
 */
function getSpreadsheet() {
  const props = PropertiesService.getScriptProperties();

  const spreadsheetId = String(
    props.getProperty('SPREADSHEET_ID') || ''
  ).trim();

  if (spreadsheetId) {
    try {
      return SpreadsheetApp.openById(spreadsheetId);
    } catch (error) {
      throw new Error(
        'SPREADSHEET_ID tidak valid / tidak dapat diakses. ' +
        'Periksa Script Properties SPREADSHEET_ID dan permission Spreadsheet. ' +
        'Detail: ' + error.message
      );
    }
  }

  // Useful when the script is container-bound, but NOT reliable
  // for a standalone Web App.
  const active = SpreadsheetApp.getActiveSpreadsheet();

  if (active) {
    return active;
  }

  throw new Error(
    'Spreadsheet belum dikonfigurasi. Tambahkan Script Property ' +
    'SPREADSHEET_ID dengan ID Google Spreadsheet tujuan.'
  );
}

function getOrCreateSheet(event) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(event);

  if (!sheet) {
    sheet = ss.insertSheet(event);

    const headers = SHEET_HEADERS[event] || SHEET_HEADERS.MUTASI;

    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);

    // Basic number/date formatting.
    sheet.getRange(2, 1, Math.max(sheet.getMaxRows() - 1, 1), 1)
      .setNumberFormat('yyyy-mm-dd hh:mm:ss');

    if (headers.indexOf('amount') >= 0) {
      const amountCol = headers.indexOf('amount') + 1;
      sheet.getRange(2, amountCol, Math.max(sheet.getMaxRows() - 1, 1), 1)
        .setNumberFormat('#,##0');
    }

    if (headers.indexOf('balance') >= 0) {
      const balanceCol = headers.indexOf('balance') + 1;
      sheet.getRange(2, balanceCol, Math.max(sheet.getMaxRows() - 1, 1), 1)
        .setNumberFormat('#,##0');
    }
  }

  return sheet;
}

function buildRow(event, p) {
  const now = new Date();

  switch (event) {
    case 'TRANSFER':
      return [
        now,
        value(p.reference),
        value(p.status),
        value(p.fromAccount || p.sender),
        value(p.toAccount || p.receiver),
        numberValue(p.amount),
        numberValue(p.balance),
        numberValue(p.fee),
        value(p.description),
        value(p.transferType),
        value(p.bankCode),
        value(p.method),
        event
      ];

    case 'QRIS':
      return [
        now,
        value(p.reference),
        value(p.status),
        value(p.fromAccount || p.sender),
        value(p.toAccount || p.receiver),
        numberValue(p.amount),
        numberValue(p.balance),
        numberValue(p.fee),
        value(p.description),
        value(p.merchantName),
        value(p.method),
        event
      ];

    case 'LOGIN':
      return [
        now,
        value(p.status || p.loginResult),
        value(p.userId),
        value(p.username),
        value(p.accountNumber),
        value(p.deviceId),
        value(p.ipAddress),
        value(p.message),
        event
      ];

    case 'REGISTRASI':
      return [
        now,
        value(p.reference),
        value(p.status),
        value(p.userId),
        value(p.username),
        value(p.accountNumber),
        value(p.message),
        event
      ];

    default:
      return [
        now,
        value(p.reference),
        value(p.type),
        value(p.status),
        value(p.fromAccount || p.sender),
        value(p.toAccount || p.receiver),
        numberValue(p.amount),
        numberValue(p.balance),
        numberValue(p.fee),
        value(p.description),
        value(p.method),
        event
      ];
  }
}

function value(v) {
  return v === null || v === undefined ? '' : v;
}

function numberValue(v) {
  if (v === null || v === undefined || v === '') {
    return 0;
  }

  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
