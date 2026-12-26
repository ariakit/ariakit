import { Table } from "@ariakit/ui/components/table.ariakit.react";

export default function Example() {
  return (
    // The table scrolls in an area of its own. While the table is wider than
    // the area, the area is a tab stop with the caption as its name.
    <Table
      caption="Office opening hours"
      $nowrap
      container={{ $border: true, className: "w-md max-w-full" }}
      scroller={{ $scrollFade: true }}
      rows={[
        {
          group: "head",
          city: { header: "column", children: "Office" },
          weekdays: "Monday to Thursday",
          friday: "Friday",
          saturday: "Saturday",
          phone: "Phone",
        },
        ...offices,
      ]}
    />
  );
}

const offices = [
  {
    key: "porto",
    city: { header: "row", children: "Porto" },
    weekdays: "08:30 to 18:00",
    friday: "08:30 to 16:00",
    saturday: "Closed",
    phone: "555-0101",
  },
  {
    key: "nairobi",
    city: { header: "row", children: "Nairobi" },
    weekdays: "08:00 to 17:30",
    friday: "08:00 to 17:00",
    saturday: "09:00 to 12:00",
    phone: "555-0102",
  },
  {
    key: "osaka",
    city: { header: "row", children: "Osaka" },
    weekdays: "09:00 to 18:00",
    friday: "09:00 to 18:00",
    saturday: "Closed",
    phone: "555-0103",
  },
  {
    key: "recife",
    city: { header: "row", children: "Recife" },
    weekdays: "09:00 to 18:30",
    friday: "09:00 to 17:00",
    saturday: "10:00 to 13:00",
    phone: "555-0104",
  },
] as const;
