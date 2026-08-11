"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";

import matchesImg from "@/app/assets/17.jpg";
import interestsImg from "@/app/assets/14.jpg";
import messagesImg from "@/app/assets/16.jpg";
import searchImg from "@/app/assets/13.jpg";
import myProfileImg from "@/app/assets/12.jpg";
import membershipImg from "@/app/assets/15.jpg";

import { Card } from "@/components/ui/card";
import { MOCK_MATCHES, MOCK_MESSAGES } from "@/lib/demo/dashboard-mock";
import { RECEIVED_INTERESTS, SAVED_SEARCHES, PROFILE_SECTIONS } from "@/lib/demo/matrimony-mock";

interface ModuleTile {
  slug: string;
  title: string;
  image: StaticImageData;
  imagePosition: string;
  stat: string;
}

const unreadMessages = MOCK_MESSAGES.reduce((sum, m) => sum + m.unread, 0);
const pendingInterests = RECEIVED_INTERESTS.filter((i) => i.status === "Pending").length;
const avgCompletion = Math.round(PROFILE_SECTIONS.reduce((sum, s) => sum + s.progress, 0) / PROFILE_SECTIONS.length);

const MODULES: ModuleTile[] = [
  { slug: "matches", title: "Matches", image: matchesImg, imagePosition: "object-top", stat: `${MOCK_MATCHES.length} matches` },
  { slug: "interests", title: "Interests", image: interestsImg, imagePosition: "object-center", stat: `${pendingInterests} pending` },
  { slug: "messages", title: "Messages", image: messagesImg, imagePosition: "object-top", stat: `${unreadMessages} unread` },
  { slug: "search", title: "Search", image: searchImg, imagePosition: "object-top", stat: `${SAVED_SEARCHES.length} saved` },
  { slug: "my-profile", title: "My Profile", image: myProfileImg, imagePosition: "object-center", stat: `${avgCompletion}% complete` },
  { slug: "membership", title: "Membership", image: membershipImg, imagePosition: "object-bottom", stat: "Gold Plan" },
];

export function QuickNavGrid() {
  return (
    <section aria-label="Quick navigation">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-wed-mulberry">Quick Navigation</h2>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {MODULES.map((mod, i) => (
          <motion.div
            key={mod.slug}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: i * 0.02 }}
          >
            <Link href={`/dashboard/${mod.slug}`} className="block h-full">
              <Card className="group relative flex h-32 flex-col justify-end overflow-hidden border-none p-0">
                <Image
                  src={mod.image}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 33vw, 200px"
                  className={`object-cover transition-transform duration-300 group-hover:scale-105 ${mod.imagePosition}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <div className="relative z-10 p-2.5">
                  <p className="truncate text-xs font-semibold text-white">{mod.title}</p>
                  <p className="truncate text-[10px] text-white/80">{mod.stat}</p>
                </div>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
