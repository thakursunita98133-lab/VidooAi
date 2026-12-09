import React from 'react';
import { buildUpiPaymentUri, generateQrMatrix } from '../utils/billingRules';
import type { CurrencyCode } from '../types/billing';

interface UpiQrCodeProps {
  upiId: string;
  payeeName: string;
  amount: number;
  currency: CurrencyCode;
  planName: string;
  size?: number;
}

export const UpiQrCode: React.FC<UpiQrCodeProps> = ({
  upiId,
  payeeName,
  amount,
  currency,
  planName,
  size = 132,
}) => {
  const uri = buildUpiPaymentUri({ upiId, payeeName, amount, currency, planName });
  const matrix = generateQrMatrix(uri);
  const cells = matrix.length;

  return (
    <div className="inline-flex flex-col items-center gap-1.5 p-2.5 bg-white rounded-lg">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${cells} ${cells}`}
        role="img"
        aria-label={`UPI payment QR for ${upiId}`}
        shapeRendering="crispEdges"
      >
        <rect width={cells} height={cells} fill="#ffffff" />
        {matrix.map((row, rIdx) =>
          row.map((filled, cIdx) =>
            filled ? (
              <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#0b0d12" />
            ) : null
          )
        )}
      </svg>
      <span className="text-[11px] font-mono-tabular text-slate-800 font-medium">
        {upiId}
      </span>
    </div>
  );
};
