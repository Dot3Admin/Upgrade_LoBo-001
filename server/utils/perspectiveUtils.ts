import { PERSPECTIVE_KEYWORDS } from '../perspectiveConfig';

export function checkPerspectiveAvailability(newsList: any[], perspectiveName: string): boolean {
  const keywords = PERSPECTIVE_KEYWORDS[perspectiveName];
  if (!keywords || keywords.length === 0) return false;
  
  const combinedText = newsList.map(n => 
    `${n.title || ''} ${n.content || n.snippet || ''} ${n.description || ''}`
  ).join(' ').toLowerCase();
  
  return keywords.some(keyword => combinedText.toLowerCase().includes(keyword.toLowerCase()));
}

export function getAllPerspectiveAvailability(newsList: any[]): Record<string, boolean> {
  return Object.keys(PERSPECTIVE_KEYWORDS).reduce((acc, perspective) => {
    acc[perspective] = checkPerspectiveAvailability(newsList, perspective);
    return acc;
  }, {} as Record<string, boolean>);
}
