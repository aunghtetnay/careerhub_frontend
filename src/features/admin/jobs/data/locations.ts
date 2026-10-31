/**
 * Global city list backing the job form's Location combobox.
 *
 * Deliberately a curated list, not an exhaustive gazetteer: it exists to make
 * the common case a two-keystroke pick and to keep spelling consistent across
 * postings (so "Singapore" and "singapore" never split the Location column or
 * a future location facet). It is NOT a closed vocabulary — the combobox
 * accepts any typed value, because a company hiring somewhere not on this
 * list must not be blocked by it.
 *
 * "Remote" leads the list because it is the single most-picked value and is
 * not a city at all. Everything after it is grouped by region, and each entry
 * carries its country so the ambiguous names (there are several Cambridges)
 * stay distinguishable.
 */
export const REMOTE_LOCATION = 'Remote'

export const LOCATION_GROUPS: { region: string; cities: string[] }[] = [
  {
    region: 'Southeast Asia',
    cities: [
      'Yangon, Myanmar',
      'Mandalay, Myanmar',
      'Nay Pyi Taw, Myanmar',
      'Bangkok, Thailand',
      'Chiang Mai, Thailand',
      'Singapore',
      'Kuala Lumpur, Malaysia',
      'Penang, Malaysia',
      'Jakarta, Indonesia',
      'Bali, Indonesia',
      'Manila, Philippines',
      'Cebu, Philippines',
      'Ho Chi Minh City, Vietnam',
      'Hanoi, Vietnam',
      'Da Nang, Vietnam',
      'Phnom Penh, Cambodia',
      'Vientiane, Laos',
    ],
  },
  {
    region: 'East Asia',
    cities: [
      'Tokyo, Japan',
      'Osaka, Japan',
      'Seoul, South Korea',
      'Beijing, China',
      'Shanghai, China',
      'Shenzhen, China',
      'Guangzhou, China',
      'Hong Kong',
      'Taipei, Taiwan',
    ],
  },
  {
    region: 'South Asia',
    cities: [
      'Bengaluru, India',
      'Hyderabad, India',
      'Mumbai, India',
      'Delhi, India',
      'Pune, India',
      'Chennai, India',
      'Gurugram, India',
      'Karachi, Pakistan',
      'Lahore, Pakistan',
      'Dhaka, Bangladesh',
      'Colombo, Sri Lanka',
      'Kathmandu, Nepal',
    ],
  },
  {
    region: 'Oceania',
    cities: [
      'Sydney, Australia',
      'Melbourne, Australia',
      'Brisbane, Australia',
      'Perth, Australia',
      'Auckland, New Zealand',
      'Wellington, New Zealand',
    ],
  },
  {
    region: 'Middle East',
    cities: [
      'Dubai, UAE',
      'Abu Dhabi, UAE',
      'Doha, Qatar',
      'Riyadh, Saudi Arabia',
      'Tel Aviv, Israel',
      'Istanbul, Turkey',
      'Amman, Jordan',
    ],
  },
  {
    region: 'Europe',
    cities: [
      'London, United Kingdom',
      'Manchester, United Kingdom',
      'Edinburgh, United Kingdom',
      'Dublin, Ireland',
      'Amsterdam, Netherlands',
      'Berlin, Germany',
      'Munich, Germany',
      'Hamburg, Germany',
      'Paris, France',
      'Madrid, Spain',
      'Barcelona, Spain',
      'Lisbon, Portugal',
      'Milan, Italy',
      'Rome, Italy',
      'Zurich, Switzerland',
      'Geneva, Switzerland',
      'Vienna, Austria',
      'Stockholm, Sweden',
      'Copenhagen, Denmark',
      'Oslo, Norway',
      'Helsinki, Finland',
      'Warsaw, Poland',
      'Kraków, Poland',
      'Prague, Czechia',
      'Budapest, Hungary',
      'Bucharest, Romania',
      'Brussels, Belgium',
      'Tallinn, Estonia',
    ],
  },
  {
    region: 'Africa',
    cities: [
      'Lagos, Nigeria',
      'Nairobi, Kenya',
      'Cairo, Egypt',
      'Cape Town, South Africa',
      'Johannesburg, South Africa',
      'Accra, Ghana',
      'Casablanca, Morocco',
      'Kigali, Rwanda',
    ],
  },
  {
    region: 'North America',
    cities: [
      'New York, NY, USA',
      'San Francisco, CA, USA',
      'Seattle, WA, USA',
      'Los Angeles, CA, USA',
      'Austin, TX, USA',
      'Chicago, IL, USA',
      'Boston, MA, USA',
      'Denver, CO, USA',
      'Atlanta, GA, USA',
      'Miami, FL, USA',
      'Washington, DC, USA',
      'Toronto, Canada',
      'Vancouver, Canada',
      'Montreal, Canada',
      'Mexico City, Mexico',
      'Guadalajara, Mexico',
    ],
  },
  {
    region: 'South America',
    cities: [
      'São Paulo, Brazil',
      'Rio de Janeiro, Brazil',
      'Buenos Aires, Argentina',
      'Santiago, Chile',
      'Bogotá, Colombia',
      'Medellín, Colombia',
      'Lima, Peru',
      'Montevideo, Uruguay',
    ],
  },
]

/** Flat list, `Remote` first — what the combobox actually searches. */
export const LOCATION_OPTIONS: string[] = [
  REMOTE_LOCATION,
  ...LOCATION_GROUPS.flatMap((group) => group.cities),
]
