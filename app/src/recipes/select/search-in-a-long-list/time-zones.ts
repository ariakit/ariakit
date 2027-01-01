export interface TimeZone {
  /** The name of the zone in the IANA database, which the browser knows. */
  id: string;
  city: string;
  country: string;
}

// A few cities, from west to east. An app can list all the zones that the
// browser knows with `Intl.supportedValuesOf("timeZone")`.
export const timeZones: TimeZone[] = [
  { id: "Pacific/Honolulu", city: "Honolulu", country: "United States" },
  { id: "America/Anchorage", city: "Anchorage", country: "United States" },
  { id: "America/Los_Angeles", city: "Los Angeles", country: "United States" },
  { id: "America/Vancouver", city: "Vancouver", country: "Canada" },
  { id: "America/Denver", city: "Denver", country: "United States" },
  { id: "America/Chicago", city: "Chicago", country: "United States" },
  { id: "America/Mexico_City", city: "Mexico City", country: "Mexico" },
  { id: "America/Bogota", city: "Bogotá", country: "Colombia" },
  { id: "America/Lima", city: "Lima", country: "Peru" },
  { id: "America/New_York", city: "New York", country: "United States" },
  { id: "America/Toronto", city: "Toronto", country: "Canada" },
  { id: "America/Santiago", city: "Santiago", country: "Chile" },
  {
    id: "America/Argentina/Buenos_Aires",
    city: "Buenos Aires",
    country: "Argentina",
  },
  { id: "America/Sao_Paulo", city: "São Paulo", country: "Brazil" },
  { id: "Atlantic/Azores", city: "Ponta Delgada", country: "Portugal" },
  { id: "Africa/Accra", city: "Accra", country: "Ghana" },
  { id: "Europe/Dublin", city: "Dublin", country: "Ireland" },
  { id: "Europe/Lisbon", city: "Lisbon", country: "Portugal" },
  { id: "Europe/London", city: "London", country: "United Kingdom" },
  { id: "Africa/Lagos", city: "Lagos", country: "Nigeria" },
  { id: "Europe/Berlin", city: "Berlin", country: "Germany" },
  { id: "Europe/Madrid", city: "Madrid", country: "Spain" },
  { id: "Europe/Oslo", city: "Oslo", country: "Norway" },
  { id: "Europe/Paris", city: "Paris", country: "France" },
  { id: "Europe/Rome", city: "Rome", country: "Italy" },
  { id: "Africa/Cairo", city: "Cairo", country: "Egypt" },
  { id: "Africa/Johannesburg", city: "Johannesburg", country: "South Africa" },
  { id: "Europe/Athens", city: "Athens", country: "Greece" },
  { id: "Europe/Helsinki", city: "Helsinki", country: "Finland" },
  { id: "Africa/Nairobi", city: "Nairobi", country: "Kenya" },
  { id: "Europe/Istanbul", city: "Istanbul", country: "Türkiye" },
  { id: "Asia/Dubai", city: "Dubai", country: "United Arab Emirates" },
  { id: "Asia/Karachi", city: "Karachi", country: "Pakistan" },
  { id: "Asia/Kolkata", city: "Mumbai", country: "India" },
  { id: "Asia/Dhaka", city: "Dhaka", country: "Bangladesh" },
  { id: "Asia/Bangkok", city: "Bangkok", country: "Thailand" },
  { id: "Asia/Jakarta", city: "Jakarta", country: "Indonesia" },
  { id: "Asia/Hong_Kong", city: "Hong Kong", country: "China" },
  { id: "Asia/Manila", city: "Manila", country: "Philippines" },
  { id: "Asia/Singapore", city: "Singapore", country: "Singapore" },
  { id: "Australia/Perth", city: "Perth", country: "Australia" },
  { id: "Asia/Seoul", city: "Seoul", country: "South Korea" },
  { id: "Asia/Tokyo", city: "Tokyo", country: "Japan" },
  { id: "Australia/Brisbane", city: "Brisbane", country: "Australia" },
  { id: "Australia/Sydney", city: "Sydney", country: "Australia" },
  { id: "Pacific/Auckland", city: "Auckland", country: "New Zealand" },
];
