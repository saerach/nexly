export interface Avatar {
  id: string;
  name: string;
  role: string;
  image: string;
  greeting: string;
  dataAiHint?: string;
}

export interface Message {
  id: string;
  text: string;
  sender: 'user' | 'avatar';
  timestamp: number;
}
