import { prisma } from "@/lib/db/prisma";

const DEFAULT_STORIES = [
  {
    title: "How We Met",
    description:
      "Placeholder for Mohit & Divya's first meeting story. Edit this section from the Website Content dashboard.",
    storyDate: "Date TBD",
    location: "",
    sortOrder: 1,
  },
  {
    title: "The Beginning",
    description:
      "Placeholder for how the journey began. Upload a photograph and customize this memory in the dashboard.",
    storyDate: "Date TBD",
    location: "",
    sortOrder: 2,
  },
  {
    title: "Beautiful Memories",
    description:
      "Placeholder for cherished moments together before the wedding celebrations.",
    storyDate: "Date TBD",
    location: "",
    sortOrder: 3,
  },
  {
    title: "The Journey Together",
    description:
      "Placeholder for milestones shared with family and loved ones.",
    storyDate: "Date TBD",
    location: "",
    sortOrder: 4,
  },
  {
    title: "A New Beginning",
    description:
      "Placeholder for the engagement and blessings from both families.",
    storyDate: "Date TBD",
    location: "",
    sortOrder: 5,
  },
  {
    title: "Forever Starts Here",
    description:
      "Join us as Mohit Rathor & Divya Rathor begin their lifelong journey together.",
    storyDate: "Wedding Day",
    location: "",
    sortOrder: 6,
  },
];

const DEFAULT_CHECKLIST_TASKS = [
  "Finalize Venue",
  "Finalize Guest List",
  "Book Caterer",
  "Book DJ",
  "Book Photographer",
  "Book Videographer",
  "Book Decoration",
  "Book Lighting",
  "Finalize Barat Arrangements",
  "Finalize Invitation Cards",
  "Distribute Invitations",
  "Confirm Guest Attendance",
  "Finalize Shopping",
  "Confirm Accommodation",
  "Confirm Transportation",
  "Complete Payments",
];

const DEFAULT_BUDGET_CATEGORIES = [
  "Venue",
  "Catering",
  "Decoration",
  "DJ and Sound",
  "Lighting",
  "Photography",
  "Transportation",
  "Shopping",
  "Gifts",
  "Accommodation",
  "Other",
];

let bootstrapped = false;

export async function ensureInitialWeddingData(): Promise<void> {
  if (bootstrapped) return;

  await prisma.weddingProfile.upsert({
    where: { id: "main" },
    update: {},
    create: {
      id: "main",
      groomName: "Mohit Rathor",
      brideName: "Divya Rathor",
    },
  });

  await prisma.baratPlan.upsert({
    where: { id: "main" },
    update: {},
    create: {
      id: "main",
      servicesJson: JSON.stringify({
        bandParty: { booked: false, vendor: "", cost: 0 },
        dhol: { booked: false, vendor: "", cost: 0 },
        horse: { booked: false, vendor: "", cost: 0 },
        decoratedVehicle: { booked: false, vendor: "", cost: 0 },
        danceGroup: { booked: false, vendor: "", cost: 0 },
        fireworks: { booked: false, vendor: "", cost: 0 },
        transportation: { booked: false, vendor: "", cost: 0 },
      }),
      checklistJson: JSON.stringify([
        { id: "b1", title: "Confirm Band Party & Brass", done: false },
        { id: "b2", title: "Confirm Dhol Players", done: false },
        { id: "b3", title: "Book Ghodi / Horse & Chhatri", done: false },
        { id: "b4", title: "Decorate Groom Car", done: false },
        { id: "b5", title: "Verify Barat Route & Police/Traffic Clearance", done: false },
        { id: "b6", title: "Arrange Guest Buses & Cars", done: false },
      ]),
    },
  });

  const storyCount = await prisma.weddingStory.count();
  if (storyCount === 0) {
    await prisma.weddingStory.createMany({ data: DEFAULT_STORIES });
  }

  const taskCount = await prisma.weddingTask.count();
  if (taskCount === 0) {
    await prisma.weddingTask.createMany({
      data: DEFAULT_CHECKLIST_TASKS.map((title) => ({
        title,
        priority: "Medium",
        status: "Pending",
      })),
    });
  }

  const budgetCount = await prisma.categoryBudget.count();
  if (budgetCount === 0) {
    await prisma.categoryBudget.createMany({
      data: DEFAULT_BUDGET_CATEGORIES.map((category) => ({
        category,
        allocatedAmount: 0,
      })),
    });
  }

  bootstrapped = true;
}

export async function hasSuperAdmin(): Promise<boolean> {
  const count = await prisma.user.count({
    where: { role: "SUPER_ADMIN", isActive: true },
  });
  return count > 0;
}
