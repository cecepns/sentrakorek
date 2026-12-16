import EscPosEncoder from 'esc-pos-encoder';

const PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
];

let cachedCharacteristic = null;
let cachedDeviceName = '';

export const getConnectedPrinterName = () => (cachedCharacteristic ? cachedDeviceName : '');

export async function connectBluetoothPrinter() {
  if (typeof navigator === 'undefined' || !navigator.bluetooth) {
    throw new Error('Browser tidak mendukung Web Bluetooth. Gunakan Chrome di Android / Desktop (HTTPS).');
  }

  if (cachedCharacteristic && cachedCharacteristic.service?.device?.gatt?.connected) {
    return { characteristic: cachedCharacteristic, deviceName: cachedDeviceName };
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICE_UUIDS,
  });

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writeChar = null;
  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const char of chars) {
      if (char.properties.write || char.properties.writeWithoutResponse) {
        writeChar = char;
        break;
      }
    }
    if (writeChar) break;
  }

  if (!writeChar) {
    throw new Error('Karakteristik tulis printer Bluetooth tidak ditemukan.');
  }

  cachedCharacteristic = writeChar;
  cachedDeviceName = device.name || 'Printer Thermal';
  device.addEventListener('gattserverdisconnected', () => {
    cachedCharacteristic = null;
    cachedDeviceName = '';
  });

  return { characteristic: writeChar, deviceName: cachedDeviceName };
}

async function sendEscPosBytes(characteristic, bytes) {
  const chunkSize = 100;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.slice(i, i + chunkSize);
    if (characteristic.properties.writeWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else {
      await characteristic.writeValue(chunk);
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

export async function printBarcodeThermal({ title, code, subtitle, extraInfo, copies = 1, paperSize = '58' }) {
  const { characteristic, deviceName } = await connectBluetoothPrinter();
  const count = Math.max(1, Math.min(20, parseInt(copies, 10) || 1));
  const is80 = String(paperSize) === '80';
  const maxChars = is80 ? 48 : 32;
  const qrSize = is80 ? 7 : 5;
  const barcodeHeight = is80 ? 64 : 48;

  for (let i = 0; i < count; i++) {
    const encoder = new EscPosEncoder();
    encoder
      .initialize()
      .align('center')
      .bold(true)
      .line('CAHAYA MULUR BAROKAH')
      .bold(false)
      .line(String(title || '').slice(0, maxChars));

    if (subtitle) {
      encoder.line(String(subtitle).slice(0, maxChars));
    }

    encoder
      .newline()
      .qrcode(String(code), 1, qrSize, 'm')
      .newline()
      .barcode(String(code), 'code128', barcodeHeight)
      .line(String(code));

    if (extraInfo) {
      encoder.line(String(extraInfo).slice(0, maxChars));
    }

    encoder.newline(3);

    const bytes = encoder.encode();
    await sendEscPosBytes(characteristic, bytes);
  }

  return deviceName;
}

export async function printReceiptThermal({ transaction, paperSize = '58' }) {
  const { characteristic, deviceName } = await connectBluetoothPrinter();
  const is80 = String(paperSize) === '80';
  const width = is80 ? 48 : 32;
  const divider = '-'.repeat(width);

  const rowText = (left, right) => {
    const l = String(left || '');
    const r = String(right || '');
    const space = Math.max(1, width - l.length - r.length);
    return `${l.slice(0, Math.max(1, width - r.length - 1))}${' '.repeat(space)}${r}`;
  };

  const fmtRp = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;

  const encoder = new EscPosEncoder();
  encoder
    .initialize()
    .align('center')
    .bold(true)
    .line('CAHAYA MULUR BAROKAH')
    .bold(false)
    .line('Distributor & Grosir Korek Api')
    .line(divider)
    .align('left')
    .line(rowText('No:', transaction.invoice_number))
    .line(rowText('Bayar:', String(transaction.payment_method || '').toUpperCase()));

  if (transaction.store_name) {
    encoder.line(rowText('Toko:', transaction.store_name));
  }

  encoder.line(divider);

  for (const item of transaction.items || []) {
    encoder.bold(true).line(String(item.product_name || '').slice(0, width)).bold(false);
    encoder.line(rowText(`${item.qty} ${item.unit} x ${fmtRp(item.unit_price)}`, fmtRp(item.subtotal)));
    if (Number(item.bonus_qty) > 0) {
      encoder.line(rowText(`+ Bonus (${item.bonus_note || item.product_name})`, `${item.bonus_qty} pcs`));
    }
    if (Number(item.discount_amount) > 0) {
      encoder.line(rowText('  Diskon item', `-${fmtRp(item.discount_amount)}`));
    }
  }

  encoder
    .line(divider)
    .line(rowText('Subtotal', fmtRp(transaction.subtotal)));

  if (Number(transaction.discount_amount) > 0) {
    encoder.line(rowText('Diskon Nota', `-${fmtRp(transaction.discount_amount)}`));
  }
  if (Number(transaction.shipping_cost) > 0) {
    encoder.line(rowText('Ongkir', fmtRp(transaction.shipping_cost)));
  }

  encoder
    .bold(true)
    .line(rowText('TOTAL', fmtRp(transaction.grand_total)))
    .bold(false)
    .line(rowText('Dibayar', fmtRp(transaction.paid_amount)))
    .line(rowText('Kembali', fmtRp(transaction.change_amount)))
    .line(divider)
    .align('center')
    .line('Terima kasih!')
    .newline(3);

  await sendEscPosBytes(characteristic, encoder.encode());
  return deviceName;
}
