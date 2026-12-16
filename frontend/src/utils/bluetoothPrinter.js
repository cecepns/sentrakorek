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

export async function printBarcodeThermal({ title, code, subtitle, extraInfo, copies = 1 }) {
  const { characteristic, deviceName } = await connectBluetoothPrinter();
  const count = Math.max(1, Math.min(20, parseInt(copies, 10) || 1));

  for (let i = 0; i < count; i++) {
    const encoder = new EscPosEncoder();
    encoder
      .initialize()
      .align('center')
      .bold(true)
      .line('CAHAYA MULUR BAROKAH')
      .bold(false)
      .line(String(title || '').slice(0, 32));

    if (subtitle) {
      encoder.line(String(subtitle).slice(0, 32));
    }

    encoder
      .newline()
      .qrcode(String(code), 1, 6, 'm')
      .newline()
      .barcode(String(code), 'code128', 56)
      .line(String(code));

    if (extraInfo) {
      encoder.line(String(extraInfo).slice(0, 32));
    }

    encoder.newline(3);

    const bytes = encoder.encode();
    await sendEscPosBytes(characteristic, bytes);
  }

  return deviceName;
}
