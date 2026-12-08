export interface Application {
  id: number;
  playerId: number;
  jobId: number | null;
  teamId: number | null;
  agent?: { id: number; name: string } | null;
  resumeType: 'status_image' | 'profile_link';
  conversationId: string | null;
  createdAt: string;
  player: { id: number; realName: string };
  team: { id: number; teamName: string };
  job: { id: number; title: string } | null;
}
