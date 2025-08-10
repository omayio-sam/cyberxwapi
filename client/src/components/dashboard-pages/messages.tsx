import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  MessageCircle, 
  Search, 
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
  Download,
  Eye
} from 'lucide-react';

interface MessageHistory {
  id: string;
  recipient: string;
  message: string;
  messageType: string;
  status: string;
  messageId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export function MessagesPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const messagesPerPage = 20;

  const { data: messageHistory, isLoading: historyLoading, refetch } = useQuery<MessageHistory[]>({
    queryKey: ['/api/user/messages'],
    refetchInterval: 10000, // Refresh every 10 seconds for better responsiveness
    retry: 3,
    staleTime: 5000, // Consider data stale after 5 seconds
  });

  const filteredMessages = messageHistory?.filter(message => {
    const matchesSearch = message.recipient.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         message.message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || message.status === statusFilter;
    return matchesSearch && matchesStatus;
  }) || [];

  const totalPages = Math.ceil(filteredMessages.length / messagesPerPage);
  const paginatedMessages = filteredMessages.slice(
    (currentPage - 1) * messagesPerPage,
    currentPage * messagesPerPage
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'sent':
      case 'delivered':
        return (
          <Badge className="bg-green-100 text-green-800">
            <CheckCircle className="w-3 h-3 mr-1" />
            Delivered
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="destructive">
            <XCircle className="w-3 h-3 mr-1" />
            Failed
          </Badge>
        );
      case 'pending':
        return (
          <Badge variant="secondary">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            <Clock className="w-3 h-3 mr-1" />
            {status}
          </Badge>
        );
    }
  };

  const getStatusStats = () => {
    if (!messageHistory) return { total: 0, sent: 0, failed: 0, pending: 0 };
    
    return {
      total: messageHistory.length,
      sent: messageHistory.filter(m => ['sent', 'delivered'].includes(m.status)).length,
      failed: messageHistory.filter(m => m.status === 'failed').length,
      pending: messageHistory.filter(m => m.status === 'pending').length
    };
  };

  const stats = getStatusStats();

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const truncateMessage = (message: string, maxLength = 50) => {
    if (message.length <= maxLength) return message;
    return message.substring(0, maxLength) + '...';
  };

  const exportMessages = () => {
    if (!filteredMessages.length) {
      toast({
        title: "No Messages to Export",
        description: "There are no messages matching your current filters to export.",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const csv = [
        ['Date', 'Recipient', 'Message', 'Status', 'Message ID'].join(','),
        ...filteredMessages.map(msg => [
          `"${formatDate(msg.createdAt)}"`,
          `"${msg.recipient}"`,
          `"${msg.message.replace(/"/g, '""')}"`,
          `"${msg.status}"`,
          `"${msg.messageId || 'N/A'}"`
        ].join(','))
      ].join('\n');

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `messages-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Export Successful",
        description: `Successfully exported ${filteredMessages.length} messages to CSV file.`,
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export messages. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-responsive-2xl font-bold text-foreground">Recent Messages</h1>
        <p className="text-responsive-base text-muted-foreground mt-2">Track and monitor your WhatsApp message delivery</p>
      </div>

      {/* Stats Cards */}
      <div className="grid-responsive-2">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-responsive-sm font-medium text-muted-foreground">Total Messages</p>
                <p className="text-responsive-xl font-bold text-foreground">{stats.total}</p>
              </div>
              <MessageCircle className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-responsive-sm font-medium text-muted-foreground">Delivered</p>
                <p className="text-responsive-xl font-bold text-green-600">{stats.sent}</p>
              </div>
              <CheckCircle className="w-6 h-6 sm:w-8 sm:h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-responsive-sm font-medium text-muted-foreground">Failed</p>
                <p className="text-responsive-xl font-bold text-destructive">{stats.failed}</p>
              </div>
              <XCircle className="w-6 h-6 sm:w-8 sm:h-8 text-destructive" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-responsive-sm font-medium text-muted-foreground">Pending</p>
                <p className="text-responsive-xl font-bold text-yellow-600">{stats.pending}</p>
              </div>
              <Clock className="w-6 h-6 sm:w-8 sm:h-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card>
        <CardHeader>
          <CardTitle>Message History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex-responsive mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                <Input
                  placeholder="Search messages or phone numbers..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="sent">Delivered</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={() => refetch()}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
              <Button variant="outline" onClick={exportMessages} disabled={!filteredMessages.length}>
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </div>

          {historyLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <MessageCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {searchTerm || statusFilter !== 'all' ? 'No messages found' : 'No messages yet'}
              </h3>
              <p className="text-sm">
                {searchTerm || statusFilter !== 'all' 
                  ? 'Try adjusting your search or filter criteria'
                  : 'Your API calls will appear here once you start sending messages'
                }
              </p>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-2 sm:px-4 font-medium text-muted-foreground text-responsive-sm">Date & Time</th>
                      <th className="text-left py-3 px-2 sm:px-4 font-medium text-muted-foreground text-responsive-sm">Recipient</th>
                      <th className="text-left py-3 px-2 sm:px-4 font-medium text-muted-foreground text-responsive-sm">Message</th>
                      <th className="text-left py-3 px-2 sm:px-4 font-medium text-muted-foreground text-responsive-sm">Status</th>
                      <th className="text-left py-3 px-2 sm:px-4 font-medium text-muted-foreground text-responsive-sm hide-mobile">Message ID</th>
                      <th className="text-left py-3 px-2 sm:px-4 font-medium text-muted-foreground text-responsive-sm">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedMessages.map((message, index) => (
                      <tr key={message.id || `message-${index}`} className="border-b border-border hover:bg-muted/50 transition-colors">
                        <td className="py-3 px-2 sm:px-4 text-responsive-sm text-muted-foreground">
                          {formatDate(message.createdAt)}
                        </td>
                        <td className="py-3 px-2 sm:px-4 text-responsive-sm text-foreground font-medium">
                          {message.recipient}
                        </td>
                        <td className="py-3 px-2 sm:px-4 text-responsive-sm text-muted-foreground max-w-xs">
                          <div title={message.message} className="truncate">
                            {truncateMessage(message.message)}
                          </div>
                        </td>
                        <td className="py-3 px-2 sm:px-4">
                          {getStatusBadge(message.status)}
                          {message.errorMessage && (
                            <div className="text-xs text-destructive mt-1" title={message.errorMessage}>
                              Error: {truncateMessage(message.errorMessage, 30)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2 sm:px-4 text-responsive-sm font-mono text-muted-foreground hide-mobile">
                          <span className="text-xs bg-muted px-2 py-1 rounded">
                            {message.messageId || 'N/A'}
                          </span>
                        </td>
                        <td className="py-3 px-2 sm:px-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => {
                              console.log('View message details:', message);
                            }}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mt-6 gap-4">
                  <div className="text-responsive-sm text-muted-foreground">
                    Showing {((currentPage - 1) * messagesPerPage) + 1} to {Math.min(currentPage * messagesPerPage, filteredMessages.length)} of {filteredMessages.length} messages
                  </div>
                  <div className="flex space-x-2 justify-center sm:justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((prev: number) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    <div className="flex space-x-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        const pageNum = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i;
                        return (
                          <Button
                            key={pageNum}
                            variant={currentPage === pageNum ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(pageNum)}
                            className="w-10"
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((prev: number) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}