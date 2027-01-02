/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  IconBulb,
  IconCamera,
  IconCloudRain,
  IconShoe,
} from "@tabler/icons-react";

export interface Stop {
  time: string;
  name: string;
  detail: string;
  photo: string;
  status: "Booked" | "On hold" | "Free";
}

export interface Day {
  id: string;
  label: string;
  date: string;
  /** The place on the map, in percent. */
  x: number;
  y: number;
  stops: Stop[];
}

const pier = "1439066615861-d1af74d74000";
const forest = "1441974231531-c6227db76b6e";
const canyon = "1474044159687-1ee9f3a51722";
const lodge = "1510798831971-661eb04b3739";
const dunes = "1473580044384-7ba9967e16a0";
const market = "1533900298318-6b8da08a523e";
const city = "1480714378408-67cf0d13bc1b";
const bridge = "1501594907352-04cda38ebc29";

export const days: Day[] = [
  {
    id: "thu",
    label: "Thu",
    date: "12",
    x: 20,
    y: 66,
    stops: [
      {
        time: "09:40",
        name: "Land and pick up the car",
        detail: "Desk 4, 15 min",
        photo: city,
        status: "Booked",
      },
      {
        time: "12:00",
        name: "Lunch at the old market",
        detail: "Table for four",
        photo: market,
        status: "On hold",
      },
      {
        time: "15:30",
        name: "Walk to the pier",
        detail: "3.2 km, easy",
        photo: pier,
        status: "Free",
      },
      {
        time: "20:00",
        name: "Cabin by the lake",
        detail: "2 nights",
        photo: lodge,
        status: "Booked",
      },
    ],
  },
  {
    id: "fri",
    label: "Fri",
    date: "13",
    x: 38,
    y: 34,
    stops: [
      {
        time: "08:30",
        name: "Forest trail",
        detail: "11 km, moderate",
        photo: forest,
        status: "Free",
      },
      {
        time: "13:00",
        name: "Picnic at the canyon",
        detail: "Bring water",
        photo: canyon,
        status: "Free",
      },
      {
        time: "17:00",
        name: "Hot spring",
        detail: "Four tickets",
        photo: pier,
        status: "Booked",
      },
      {
        time: "21:30",
        name: "Northern lights",
        detail: "If the sky is clear",
        photo: lodge,
        status: "On hold",
      },
    ],
  },
  {
    id: "sat",
    label: "Sat",
    date: "14",
    x: 64,
    y: 42,
    stops: [
      {
        time: "10:00",
        name: "Drive to the coast",
        detail: "184 km, 2 h 40 min",
        photo: bridge,
        status: "Free",
      },
      {
        time: "13:30",
        name: "Black dunes by jeep",
        detail: "Four seats",
        photo: dunes,
        status: "Booked",
      },
      {
        time: "18:00",
        name: "Harbor dinner",
        detail: "Table for four",
        photo: market,
        status: "On hold",
      },
      {
        time: "21:00",
        name: "Hotel at the bridge",
        detail: "1 night",
        photo: bridge,
        status: "Booked",
      },
    ],
  },
  {
    id: "sun",
    label: "Sun",
    date: "15",
    x: 82,
    y: 70,
    stops: [
      {
        time: "09:00",
        name: "Canyon view point",
        detail: "40 min",
        photo: canyon,
        status: "Free",
      },
      {
        time: "11:30",
        name: "Coffee in the city",
        detail: "Near the station",
        photo: city,
        status: "Free",
      },
      {
        time: "14:00",
        name: "Return the car",
        detail: "Full tank",
        photo: bridge,
        status: "Booked",
      },
      {
        time: "17:20",
        name: "Flight home",
        detail: "Gate opens 16:35",
        photo: city,
        status: "Booked",
      },
    ],
  },
];

export const people = [
  { name: "Maya Rossi", initials: "MR", photo: "1494790108377-be9c29b29330" },
  { name: "Omar Haddad", initials: "OH", photo: "1507003211169-0a1dd7228f2d" },
  { name: "Nia Cole", initials: "NC", photo: "1531123897727-8f129e1688ce" },
  { name: "Ines Laurent", initials: "IL", photo: "1438761681033-6461ffad8d80" },
];

export const trips = [
  { name: "North coast", date: "Jun 12", photo: pier },
  { name: "Desert week", date: "Aug 3", photo: dunes },
  { name: "City weekend", date: "Oct 18", photo: city },
];

export const costs = [
  { name: "Stays", amount: 310, color: "bg-brand" },
  { name: "Car", amount: 145, color: "bg-[oklch(0.7_0.15_165)]" },
  { name: "Food", amount: 220, color: "bg-[oklch(0.76_0.15_75)]" },
  { name: "Tours", amount: 175, color: "bg-[oklch(0.65_0.2_340)]" },
];

export const packing = [
  { name: "Rain jacket", icon: IconCloudRain },
  { name: "Hiking boots", icon: IconShoe },
  { name: "Head lamp", icon: IconBulb },
  { name: "Camera", icon: IconCamera },
];

export const cover = "1493246507139-91e8fad9978e";
