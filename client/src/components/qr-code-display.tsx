import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface QRCodeDisplayProps {
  qrCode: string | null;
  isConnected: boolean;
  onGenerateQR: () => void;
  isGenerating: boolean;
}

export function QRCodeDisplay({ qrCode, isConnected, onGenerateQR, isGenerating }: QRCodeDisplayProps) {
  const [timeRemaining, setTimeRemaining] = useState(300); // 5 minutes in seconds

  useEffect(() => {
    if (!qrCode || isConnected) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrCode, isConnected]);

  useEffect(() => {
    if (qrCode && !isConnected) {
      setTimeRemaining(300); // Reset timer when new QR code is generated
    }
  }, [qrCode, isConnected]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  if (isConnected) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"/>
          </svg>
        </div>
        <h3 className="text-lg font-medium text-slate-900 mb-2">WhatsApp Connected!</h3>
        <p className="text-slate-600 mb-4">Your account is connected and ready to send messages</p>
      </div>
    );
  }

  if (!qrCode) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-slate-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z"/>
          </svg>
        </div>
        <h3 className="text-lg font-medium text-slate-900 mb-2">Connect Your WhatsApp</h3>
        <p className="text-slate-600 mb-6">Scan the QR code with your WhatsApp to connect your account</p>
        
        <Button 
          onClick={onGenerateQR}
          disabled={isGenerating}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            'Generate QR Code'
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="text-center py-8">
      <div className="w-48 h-48 mx-auto mb-4 border-2 border-slate-200 rounded-lg overflow-hidden">
        <img 
          src={qrCode} 
          alt="WhatsApp QR Code" 
          className="w-full h-full object-contain"
        />
      </div>
      <h3 className="text-lg font-medium text-slate-900 mb-2">Scan with WhatsApp</h3>
      <p className="text-slate-600 mb-4">Open WhatsApp on your phone and scan this QR code</p>
      <p className="text-sm text-slate-500">
        QR code expires in <span className="font-mono">{formatTime(timeRemaining)}</span>
      </p>
      {timeRemaining === 0 && (
        <Button 
          onClick={onGenerateQR}
          disabled={isGenerating}
          className="mt-4 bg-blue-600 hover:bg-blue-700"
          size="sm"
        >
          Generate New QR Code
        </Button>
      )}
    </div>
  );
}
