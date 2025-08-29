
export interface Avatar {
  id: string;
  name: string;
  role: string;
  image: string;
  dataAiHint?: string;
  identityContext: string;
}

export interface Message {
  id: string;
  text: string;
  sender: 'user' | 'avatar';
  timestamp: number;
  photoDataUri?: string;
  avatar?: Avatar; // To specify which avatar is speaking in team chat
}
