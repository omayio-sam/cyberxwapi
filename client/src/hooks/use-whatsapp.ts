import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface WhatsAppStatus {
  isConnected: boolean;
  phoneNumber: string | null;
  qrCode: string | null;
}

export function useWhatsApp() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: status, isLoading } = useQuery({
    queryKey: ['/api/whatsapp/status'],
    refetchInterval: 1000, // Poll every 1 second for instant connection feedback
    queryFn: async (): Promise<WhatsAppStatus> => {
      const response = await fetch('/api/whatsapp/status', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch WhatsApp status');
      return response.json();
    },
  });

  const generateQRMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/whatsapp/generate-qr');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/status'] });
      toast({
        title: "QR Code Generated",
        description: "Please scan the QR code with your WhatsApp app.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to generate QR code",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/whatsapp/disconnect');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/status'] });
      toast({
        title: "WhatsApp Disconnected",
        description: "Your WhatsApp account has been disconnected.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to disconnect",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    status,
    isLoading,
    generateQR: () => generateQRMutation.mutate(),
    disconnect: () => disconnectMutation.mutate(),
    isGenerating: generateQRMutation.isPending,
    isDisconnecting: disconnectMutation.isPending,
  };
}
