export interface VehicleNotes {
  vehicle_type?: string;
  color?: string;
  make_guess?: string;
  plate_style?: string;
  notes?: string;
  model?: string;
}

export interface PlateResult {
  plate_number: string;
  formatted_plate: string;
  is_valid_format: boolean;
  series?: "standard" | "bharat" | null;
  state_code?: string | null;
  state?: string | null;
  region?: string | null;
  confidence: number;
  detection_confidence: number;
  ocr_confidence: number;
  char_confidences: number[];
  bbox_coordinates: number[];
  cropped_image?: string | null;
  record_id?: number | null;
}

export interface DetectionResponse {
  success: boolean;
  plates_found: number;
  plates: PlateResult[];
  annotated_image?: string | null;
  original_image_url?: string | null;
  ai_insights?: VehicleNotes | null;
  image_size: number[];
  processing_time_ms: number;
  message: string;
}

export interface HistoryRecord {
  id: number;
  is_sample: boolean;
  plate_number: string;
  formatted_plate: string;
  state?: string | null;
  is_valid_format: boolean;
  confidence: number;
  cropped_image_url?: string | null;
  original_image_url?: string | null;
  ai_insights?: VehicleNotes | null;
  is_verified: boolean;
  processing_time_ms?: number | null;
  created_at?: string | null;
}

export interface Stats {
  total_scans: number;
  verified: number;
  valid_format: number;
  average_confidence: number;
  top_states: { state: string; count: number }[];
  last_7_days: { date: string; count: number }[];
}

export interface Health {
  status: "ok" | "degraded";
  database: string;
  database_kind: string;
  detector_model: string;
  ocr_model: string;
  cloudinary: boolean;
  gemini: boolean;
}
