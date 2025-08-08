import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Clock,
  MessageCircle,
  CheckCircle,
  XCircle
} from 'lucide-react';

interface MessageHistory {
  id: string;
  recipient: string;
  message: string;
  status: string;
  createdAt: string;
}

export function AnalyticsPage() {
  const { data: messageHistory, isLoading } = useQuery<MessageHistory[]>({
    queryKey: ['/api/user/messages'],
  });

  // Calculate analytics from message history
  const analytics = messageHistory ? {
    totalMessages: messageHistory.length,
    successRate: messageHistory.length > 0 
      ? (messageHistory.filter(m => ['sent', 'delivered'].includes(m.status)).length / messageHistory.length * 100)
      : 0,
    failureRate: messageHistory.length > 0
      ? (messageHistory.filter(m => m.status === 'failed').length / messageHistory.length * 100)
      : 0,
    uniqueRecipients: new Set(messageHistory.map(m => m.recipient)).size,
    todayMessages: messageHistory.filter(m => {
      const today = new Date();
      const messageDate = new Date(m.createdAt);
      return messageDate.toDateString() === today.toDateString();
    }).length,
    weekMessages: messageHistory.filter(m => {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const messageDate = new Date(m.createdAt);
      return messageDate >= weekAgo;
    }).length,
  } : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Analytics</h1>
        <p className="text-slate-600 mt-2">Monitor your messaging performance and trends</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Total Messages</p>
                    <p className="text-2xl font-bold text-slate-900">{analytics?.totalMessages || 0}</p>
                  </div>
                  <MessageCircle className="w-8 h-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Success Rate</p>
                    <p className="text-2xl font-bold text-green-600">
                      {analytics?.successRate.toFixed(1) || '0'}%
                    </p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Unique Recipients</p>
                    <p className="text-2xl font-bold text-purple-600">{analytics?.uniqueRecipients || 0}</p>
                  </div>
                  <Users className="w-8 h-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">Today</p>
                    <p className="text-2xl font-bold text-orange-600">{analytics?.todayMessages || 0}</p>
                  </div>
                  <Clock className="w-8 h-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts and Detailed Analytics */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5" />
                  <span>Message Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span className="text-sm text-slate-600">Successful</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium">
                        {messageHistory?.filter(m => ['sent', 'delivered'].includes(m.status)).length || 0}
                      </span>
                      <span className="text-xs text-slate-500">
                        ({analytics?.successRate.toFixed(1) || '0'}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <XCircle className="w-4 h-4 text-red-500" />
                      <span className="text-sm text-slate-600">Failed</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium">
                        {messageHistory?.filter(m => m.status === 'failed').length || 0}
                      </span>
                      <span className="text-xs text-slate-500">
                        ({analytics?.failureRate.toFixed(1) || '0'}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm text-slate-600">Pending</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium">
                        {messageHistory?.filter(m => m.status === 'pending').length || 0}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Visual representation */}
                <div className="mt-6">
                  <div className="w-full bg-slate-200 rounded-full h-3">
                    <div 
                      className="bg-green-500 h-3 rounded-l-full"
                      style={{ width: `${analytics?.successRate || 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mt-2">
                    <span>0%</span>
                    <span>Success Rate: {analytics?.successRate?.toFixed(1) || '0'}%</span>
                    <span>100%</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <TrendingUp className="w-5 h-5" />
                  <span>Recent Activity</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-600">Messages Today:</span>
                    <span className="font-semibold">{analytics?.todayMessages || 0}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-600">Messages This Week:</span>
                    <span className="font-semibold">{analytics?.weekMessages || 0}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-600">Average per Day:</span>
                    <span className="font-semibold">
                      {analytics?.weekMessages ? (analytics.weekMessages / 7).toFixed(1) : '0'}
                    </span>
                  </div>

                  <div className="pt-4 border-t">
                    <h4 className="text-sm font-medium text-slate-900 mb-2">Quick Insights</h4>
                    <ul className="space-y-2 text-xs text-slate-600">
                      <li>• {analytics?.uniqueRecipients || 0} unique recipients contacted</li>
                      <li>• {analytics?.successRate && analytics.successRate > 90 ? 'Excellent' : analytics?.successRate && analytics.successRate > 70 ? 'Good' : 'Needs improvement'} delivery rate</li>
                      <li>• {analytics?.todayMessages || 0} messages sent today</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {!messageHistory?.length && (
            <Card>
              <CardContent className="p-12 text-center">
                <BarChart3 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-900 mb-2">No Data Available</h3>
                <p className="text-slate-600">
                  Start sending messages to see detailed analytics and insights.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
