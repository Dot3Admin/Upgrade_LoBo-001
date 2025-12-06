import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ConflictCardGrid, type ConflictData } from '@/components/ConflictCard';
import { Button } from '@/components/ui/button';
import { RefreshCw, Zap, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { apiRequest } from '@/lib/queryClient';

interface ConflictsResponse {
  success: boolean;
  count: number;
  conflicts: ConflictData[];
}

interface IngestResponse {
  success: boolean;
  message: string;
  total: number;
  byCategory: Record<string, number>;
}

export default function VerdictConflicts() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedConflict, setSelectedConflict] = useState<ConflictData | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery<ConflictsResponse>({
    queryKey: ['/api/conflicts'],
    refetchInterval: 60000,
  });

  const ingestMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/ingest', { limit: 3 });
      return response.json() as Promise<IngestResponse>;
    },
    onSuccess: (data) => {
      toast({
        title: 'Ingestion Complete',
        description: `${data.total} new conflicts added`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/conflicts'] });
    },
    onError: () => {
      toast({
        title: 'Ingestion Failed',
        description: 'Failed to fetch and process news',
        variant: 'destructive',
      });
    },
  });

  const handleConflictClick = (conflict: ConflictData) => {
    setSelectedConflict(conflict);
    toast({
      title: 'Topic Selected',
      description: conflict.conflictTitle,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-900/20 via-transparent to-transparent" />
      
      <div className="relative z-10 container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 
                data-testid="verdict-title"
                className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400"
                style={{ textShadow: '0 0 40px rgba(6, 182, 212, 0.5)' }}
              >
                VERDICT
              </h1>
              <p className="text-gray-400 mt-1 font-mono text-sm tracking-wider">
                AI-Curated Debate Topics
              </p>
            </div>
            
            <div className="flex gap-3">
              <Button
                data-testid="button-refresh"
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching}
                className="border-cyan-500/30 text-cyan-400 hover:bg-cyan-950/50"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              
              <Button
                data-testid="button-ingest"
                size="sm"
                onClick={() => ingestMutation.mutate()}
                disabled={ingestMutation.isPending}
                className="bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white border-0"
              >
                {ingestMutation.isPending ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 mr-2" />
                )}
                Ingest News
              </Button>
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-cyan-400" />
                <h2 className="text-lg font-semibold text-gray-200">
                  Latest Conflicts
                </h2>
                <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">
                  {data?.count || 0} topics
                </span>
              </div>
              
              <ConflictCardGrid
                conflicts={data?.conflicts || []}
                isLoading={isLoading}
                onConflictClick={handleConflictClick}
              />
            </motion.div>
          </div>
          
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
              className="sticky top-4"
            >
              <div className="rounded-xl border border-gray-800 bg-gray-900/80 backdrop-blur-sm p-5">
                <h3 className="text-lg font-semibold text-gray-200 mb-4 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                  Selected Topic
                </h3>
                
                {selectedConflict ? (
                  <div className="space-y-4">
                    <p className="text-cyan-400 font-medium leading-tight">
                      {selectedConflict.conflictTitle}
                    </p>
                    
                    <div className="flex gap-2 flex-wrap">
                      <span className="px-2 py-1 text-xs rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        {selectedConflict.sideA}
                      </span>
                      <span className="text-gray-500">vs</span>
                      <span className="px-2 py-1 text-xs rounded bg-red-500/20 text-red-300 border border-red-500/30">
                        {selectedConflict.sideB}
                      </span>
                    </div>
                    
                    {selectedConflict.summary && (
                      <p className="text-sm text-gray-400">
                        {selectedConflict.summary}
                      </p>
                    )}
                    
                    <Button
                      data-testid="button-start-debate"
                      className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500"
                    >
                      Start Debate
                    </Button>
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">
                    Click a conflict card to select a debate topic
                  </p>
                )}
              </div>
              
              <div className="mt-4 rounded-xl border border-gray-800 bg-gray-900/50 p-4">
                <h4 className="text-sm font-medium text-gray-400 mb-2">Categories</h4>
                <div className="flex flex-wrap gap-2">
                  {['tech', 'business', 'society'].map((cat) => (
                    <span 
                      key={cat}
                      className="px-3 py-1 text-xs rounded-full bg-gray-800 text-gray-300 border border-gray-700"
                    >
                      {cat === 'tech' ? '테크' : cat === 'business' ? '비즈니스' : '사회'}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
