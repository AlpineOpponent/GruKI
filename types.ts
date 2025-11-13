export type AgeGroup = 'Meute' | 'Sippe';
export type Location = 'Indoor' | 'Outdoor';
export type Season = 'Frühling' | 'Sommer' | 'Herbst' | 'Winter';

export interface FormData {
  ageGroup: AgeGroup;
  childCount: number;
  location: Location;
  season: Season;
  preparation: boolean;
  keyword: string;
}

export interface Idea {
  titel: string;
  beschreibung: string;
}

export interface GroundingSource {
  web?: {
    uri: string;
    title: string;
  };
  maps?: {
    uri: string;
    title: string;
  };
}
