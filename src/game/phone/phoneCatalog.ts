import type { MissionId, MissionListItem } from '../types';

export type PhoneAppId =
  | 'home'
  | 'calls'
  | 'messages'
  | 'map'
  | 'delivery'
  | 'camera'
  | 'missions'
  | 'settings';

export type PhoneThemeId = 'amber' | 'cyan' | 'emerald';

export type PhoneDestinationCategory =
  | 'house'
  | 'shop'
  | 'garage'
  | 'hospital'
  | 'landmark'
  | 'mission';

export interface PhoneDestination {
  id: string;
  label: string;
  subtitle: string;
  category: PhoneDestinationCategory;
  x: number;
  z: number;
  color: string;
  missionId?: MissionId;
}

export interface PhoneQuickReply {
  id: string;
  label: string;
  response: string;
  triggerMissionId?: MissionId;
}

export interface PhoneContact {
  id: string;
  name: string;
  role: string;
  number: string;
  avatarText: string;
  avatarBg: string;
  greetingLine: string;
  callLines: string[];
  missionId?: MissionId;
  replies: PhoneQuickReply[];
}

export const PHONE_CONTACTS: PhoneContact[] = [
  {
    id: 'contact_ramesh',
    name: 'Ramesh Bhai',
    role: 'Market Bazaar Fixer',
    number: '555-0101',
    avatarText: 'RB',
    avatarBg: '#d97724',
    greetingLine: 'Yo Sheru! Market Bazaar is buzzing today. Ready for a quick job?',
    callLines: [
      'Ramesh: Sheru Bhai! Got a package waiting near Market Bazaar.',
      'Ramesh: Check your Missions app and set a GPS pin straight to the marker.',
      'Ramesh: Quick coins if you beat the traffic. See you there!',
    ],
    missionId: 'city_delivery',
    replies: [
      {
        id: 'rep_ramesh_yes',
        label: 'On my way!',
        response: 'Respect, Sheru! Dropping the marker in your Missions tab right now.',
        triggerMissionId: 'city_delivery',
      },
      {
        id: 'rep_ramesh_later',
        label: 'Need a ride first.',
        response: 'Call Vikram from your Delivery app — he can bring your car right to the road.',
      },
      {
        id: 'rep_ramesh_coins',
        label: 'Any coin tips?',
        response: 'Sidewalks around Sheru Chowk, the park, and safe house courtyard all have extra coins.',
      },
    ],
  },
  {
    id: 'contact_vikram',
    name: 'Vikram Garage',
    role: 'Vehicle Specialist',
    number: '555-0104',
    avatarText: 'VG',
    avatarBg: '#0284c7',
    greetingLine: 'Bhai Garage on standby. Pick an owned ride in Delivery anytime!',
    callLines: [
      'Vikram: Sheru Bhai, your engines are tuned and sparkling clean.',
      'Vikram: Whenever you need your car, Monarch SUV, or bike, tap Delivery.',
      'Vikram: If you bump into traffic, stop by the bay for a fast repair.',
    ],
    replies: [
      {
        id: 'rep_vikram_suv',
        label: 'Prep the garage!',
        response: 'All bays clear! Open the Delivery app to summon any owned vehicle nearby.',
      },
      {
        id: 'rep_vikram_thanks',
        label: 'Thanks, Vikram.',
        response: 'Always ready, boss. Drive smooth on wet roads!',
      },
    ],
  },
  {
    id: 'contact_priya',
    name: 'Priya FM',
    role: 'Nagar City Radio',
    number: '555-0142',
    avatarText: 'PF',
    avatarBg: '#db2777',
    greetingLine: 'Hey Sheru! The 10-Minute Arcade Challenge is live across town.',
    callLines: [
      'Priya: Calling all legends — the 10-Minute City Challenge is wide open!',
      'Priya: Ten checkpoints spread across Nagar City. Beat the clock for big coins.',
      'Priya: Open Missions on your phone whenever you want to roll out.',
    ],
    missionId: 'ten_minute_challenge',
    replies: [
      {
        id: 'rep_priya_challenge',
        label: 'Count me in!',
        response: 'Love it! Tap Missions -> 10-Minute Arcade Challenge when you are outside.',
        triggerMissionId: 'ten_minute_challenge',
      },
      {
        id: 'rep_priya_later',
        label: 'Maybe after sunset.',
        response: 'City lights look unreal at sunset. Catch you on the airwaves!',
      },
    ],
  },
  {
    id: 'contact_sharma',
    name: 'Inspector Sharma',
    role: 'Nagar Police HQ',
    number: '555-0199',
    avatarText: 'IS',
    avatarBg: '#b91c1c',
    greetingLine: 'Friendly arcade drill alert — think you can outrun the patrol?',
    callLines: [
      'Inspector Sharma: This is HQ checking in for the fictional arcade chase drill.',
      'Inspector Sharma: Units are staged around Sheru Chowk. Last the timer to win!',
      'Inspector Sharma: Totally safe arcade rules — no hard feelings if you lose us.',
    ],
    missionId: 'police_chase',
    replies: [
      {
        id: 'rep_sharma_drill',
        label: 'Bring on the chase!',
        response: 'Haha, brave lion! Start Police Chase Challenge from your Missions app.',
        triggerMissionId: 'police_chase',
      },
      {
        id: 'rep_sharma_chill',
        label: 'Just cruising today.',
        response: 'Fair enough! Watch those red lights at Chowk intersections.',
      },
    ],
  },
  {
    id: 'contact_dadaji',
    name: 'Dadaji',
    role: 'City Park Elder',
    number: '555-0177',
    avatarText: 'DJ',
    avatarBg: '#059669',
    greetingLine: 'Namaste Sheru! The fountain at City Park looks peaceful today.',
    callLines: [
      'Dadaji: Good day, Sheru beta. City Park benches are quiet and breezy.',
      'Dadaji: Remember, all four Colony Houses and your Safe House doors open now.',
      'Dadaji: Rest on the bed or sit on the sofa anytime you need a breather.',
    ],
    replies: [
      {
        id: 'rep_dadaji_visit',
        label: 'Visiting the park!',
        response: 'Set your GPS pin to City Park — the water looks lovely right now.',
      },
      {
        id: 'rep_dadaji_rest',
        label: 'Heading home to rest.',
        response: 'Good idea! Take care of yourself out there.',
      },
    ],
  },
];

export const STATIC_PHONE_DESTINATIONS: PhoneDestination[] = [
  {
    id: 'dest_safehouse',
    label: "Sheru's Safe House",
    subtitle: 'Private Villa & Bed',
    category: 'house',
    x: -81,
    z: -79.1,
    color: '#eab308',
  },
  {
    id: 'dest_colony_nw',
    label: 'Colony House NW',
    subtitle: 'Enterable Home',
    category: 'house',
    x: -90,
    z: 78.6,
    color: '#38bdf8',
  },
  {
    id: 'dest_colony_ne',
    label: 'Colony House NE',
    subtitle: 'Enterable Home',
    category: 'house',
    x: -72,
    z: 78.6,
    color: '#38bdf8',
  },
  {
    id: 'dest_colony_sw',
    label: 'Colony House SW',
    subtitle: 'Enterable Home',
    category: 'house',
    x: -90,
    z: 83.2,
    color: '#38bdf8',
  },
  {
    id: 'dest_colony_se',
    label: 'Colony House SE',
    subtitle: 'Enterable Home',
    category: 'house',
    x: -72,
    z: 83.3,
    color: '#38bdf8',
  },
  {
    id: 'dest_bazaar',
    label: 'Super Bazaar',
    subtitle: 'Buy & Sell Groceries',
    category: 'shop',
    x: -37,
    z: -13.2,
    color: '#34d399',
  },
  {
    id: 'dest_general',
    label: 'General Store',
    subtitle: 'Market Corner Shop',
    category: 'shop',
    x: -21,
    z: -13.8,
    color: '#f472b6',
  },
  {
    id: 'dest_autoshop',
    label: 'Auto & Style Shop',
    subtitle: 'Vehicles & Outfits',
    category: 'shop',
    x: 23,
    z: 11.5,
    color: '#f472b6',
  },
  {
    id: 'dest_garage',
    label: 'Bhai Garage',
    subtitle: 'Spawn & Repair Rides',
    category: 'garage',
    x: 81,
    z: 67.5,
    color: '#38bdf8',
  },
  {
    id: 'dest_hospital',
    label: 'City Medical Hospital',
    subtitle: 'Emergency Care & Square',
    category: 'hospital',
    x: 40,
    z: -14,
    color: '#f43f5e',
  },
  {
    id: 'dest_park',
    label: 'City Park',
    subtitle: 'Fountain & Benches',
    category: 'landmark',
    x: 81,
    z: -81,
    color: '#22c55e',
  },
  {
    id: 'dest_petrol',
    label: 'Petrol Station',
    subtitle: 'Refuel Pumps & Canopy',
    category: 'landmark',
    x: 78,
    z: 29,
    color: '#ef4444',
  },
  {
    id: 'dest_mechanic',
    label: 'Mechanic Repair Bay',
    subtitle: 'Repair, Wash & Full Service',
    category: 'garage',
    x: 73.5,
    z: 73.5,
    color: '#22d3ee',
  },
  {
    id: 'dest_royal_cafe',
    label: 'Royal Café & Bakery',
    subtitle: 'Sandwiches, Juice & Seating',
    category: 'shop',
    x: -21,
    z: 14,
    color: '#fb923c',
  },
  {
    id: 'dest_sheru_restaurant',
    label: 'Sheru Spice Restaurant',
    subtitle: 'Burgers, Pizza & Rest Tables',
    category: 'shop',
    x: -37,
    z: 13,
    color: '#f97316',
  },
  {
    id: 'dest_fresh_food_shop',
    label: 'Fresh Bite Food Shop',
    subtitle: 'Fruits, Water & Quick Bites',
    category: 'shop',
    x: -29,
    z: -70.5,
    color: '#22c55e',
  },
];

export function buildPhoneDestinations(
  missionList: MissionListItem[],
  markerLookup: Array<{ id: MissionId; x: number; z: number; color: string; status: string }>,
): PhoneDestination[] {
  const missionDests: PhoneDestination[] = [];
  markerLookup.forEach((mm) => {
    if (mm.status === 'locked') return;
    const info = missionList.find((m) => m.id === mm.id);
    if (!info) return;
    missionDests.push({
      id: `dest_mission_${mm.id}`,
      label: info.title,
      subtitle: `${info.status === 'completed' ? 'Completed' : 'Available'} · +${info.rewardCoins} coins`,
      category: 'mission',
      x: mm.x,
      z: mm.z,
      color: mm.color,
      missionId: mm.id,
    });
  });
  return [...STATIC_PHONE_DESTINATIONS, ...missionDests];
}
