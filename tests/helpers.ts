import { buildKnowledgeBase } from "@/lib/kb/load";

/** A small in-memory knowledge base so tests don't depend on /knowledge. */
export const testKb = () =>
  buildKnowledgeBase([
    {
      name: "pricing.md",
      markdown: `# Plans and pricing

## Day pass
A day pass costs ₦8,000 and includes Wi-Fi and coffee.

## Student discount
Full-time students get 20% off the monthly plan.
`,
    },
    {
      name: "rooms.md",
      markdown: `# Meeting rooms

## Booking a room
Book rooms in the app, up to 30 days ahead.

## Cancelling a booking
Cancel for free up to 2 hours before the booking starts.
`,
    },
  ]);
