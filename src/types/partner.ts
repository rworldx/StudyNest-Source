export interface PartnerRequest {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername?: string;
  senderAvatar?: string;
  receiverId: string;
  receiverName?: string;
  message?: string;
  status: 'pending' | 'accepted' | 'rejected';
  timestamp: Date;
  createdAt?: string | Date;
  matchPercentage?: number;
  senderIsOnline?: boolean;
  // Legacy fields for backward compatibility
  fromUserId?: string;
  fromUserName?: string;
  fromUserAvatar?: string;
  toUserId?: string;
  fromUserUsername?: string;
}
