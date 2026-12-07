"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import SearchBar from "./components/searchbar";
import UserStats from "./components/userstats";
import { version } from "../../package.json";
import MusicBox from "./components/musicbox";
import ChangelogPopUp from "./components/changelog";

function safeHttpsUrl(url: unknown, fallback = ""): string {
  if (typeof url !== "string" || !url.trim()) return fallback;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

export default function Home() {
  interface userStatistics {
    avatarUrl: string;
    coverUrl: string;
    countryCode: string;
    joinDate: string;
    username: string;
    previous_usernames: string[];
    level: number;
    globalRank: number;
    countryRank: number;
    performancePoints: number;
    accuracy: number;
    playTime: number;
    playCount: number;
    totalScore: number;
    maxCombo: number;
    ssCount: number;
    sshCount: number;
    sCount: number;
    shCount: number;
    aCount: number;
  }

  interface ComparisonBools {
    accuracy: boolean;
    playCount: boolean;
    totalScore: boolean;
    playTime: boolean;
    maxCombo: boolean;
  }

  const [users, setUsers] = useState<userStatistics[]>([]);
  const [warningMsg, setWarningMsg] = useState<string>("");
  const [loadingState, setLoadingState] = useState<boolean>(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearWarningMessage = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setWarningMsg("");
  }, []);

  const showWarningMessage = useCallback((msg: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setWarningMsg(String(msg));
    timerRef.current = setTimeout(() => {
      setWarningMsg("");
      timerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const comparisons: ComparisonBools[] =
    users.length >= 2
      ? [0, 1].map((index) => {
          const otherIndex = (index + 1) % 2;
          return {
            accuracy: users[index].accuracy > users[otherIndex].accuracy,
            playCount: users[index].playCount > users[otherIndex].playCount,
            totalScore: users[index].totalScore > users[otherIndex].totalScore,
            playTime: users[index].playTime > users[otherIndex].playTime,
            maxCombo: users[index].maxCombo > users[otherIndex].maxCombo,
          };
        })
      : [];

  async function getData(rawUsername: string) {
    if (loadingState) return;

    const cleaned = typeof rawUsername === "string" ? rawUsername.trim() : "";
    if (!cleaned) {
      showWarningMessage("Add a user!");
      return;
    }

    if (users.length >= 2) {
      showWarningMessage("You can only add up to two players!");
      return;
    }

    const normalizedTarget = cleaned.toLowerCase();
    const isDuplicate = users.some((existing) => {
      const matchesCurrent = existing.username?.toLowerCase() === normalizedTarget;
      const matchesPrevious = Array.isArray(existing.previous_usernames)
        ? existing.previous_usernames.some(
            (prevName) => typeof prevName === "string" && prevName.toLowerCase() === normalizedTarget
          )
        : false;
      return matchesCurrent || matchesPrevious;
    });

    if (isDuplicate) {
      showWarningMessage("User already added!");
      return;
    }

    setLoadingState(true);
    try {
      const response = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: cleaned }),
      });

      const data = await response.json();

      if (!response.ok || !data || !data.statistics || typeof data.username !== "string") {
        throw new Error("Invalid response from /api/compare");
      }

      const grades = data.statistics.grade_counts ?? {};
      const newUser: userStatistics = {
        avatarUrl: safeHttpsUrl(data.avatar_url, "/osu_logo.svg"),
        coverUrl: safeHttpsUrl(data.cover_url, ""),
        countryCode: typeof data.country_code === "string" ? data.country_code : "UN",
        joinDate: typeof data.join_date === "string" ? data.join_date : "",
        username: data.username,
        previous_usernames: Array.isArray(data.previous_usernames)
          ? data.previous_usernames.filter((n: unknown): n is string => typeof n === "string")
          : [],
        level: Number(data.statistics.level?.current ?? 0),
        globalRank:
          typeof data.statistics.global_rank === "number" ? data.statistics.global_rank : null,
        countryRank:
          typeof data.statistics.country_rank === "number" ? data.statistics.country_rank : null,
        performancePoints: Number(data.statistics.pp ?? 0),
        accuracy: Number(data.statistics.hit_accuracy ?? 0),
        playTime: Number(data.statistics.play_time ?? 0),
        playCount: Number(data.statistics.play_count ?? 0),
        totalScore: Number(data.statistics.total_score ?? 0),
        maxCombo: Number(data.statistics.maximum_combo ?? 0),
        ssCount: Number(grades.ss ?? 0),
        sshCount: Number(grades.ssh ?? 0),
        sCount: Number(grades.s ?? 0),
        shCount: Number(grades.sh ?? 0),
        aCount: Number(grades.a ?? 0),
      };

      clearWarningMessage();
      setUsers((prev) => (prev.length >= 2 ? prev : [...prev, newUser]));
    } catch (err) {
      console.error("Failed to load user comparison:", err);
      showWarningMessage("Please add a real user!");
    } finally {
      setLoadingState(false);
    }
  }

  function removeUser(target: userStatistics) {
    setUsers((prev) => prev.filter((user) => user !== target));
  }

  function resetUsers() {
    setUsers([]);
    clearWarningMessage();
  }

  return (
    <div className="relative font-sans flex flex-col items-center justify-center min-h-screen overflow-hidden">
      <ChangelogPopUp />
      <MusicBox />
      <main className="pt-8 pb-12 flex flex-col gap-[16px] flex-1 justify-center items-center sm:items-start w-full px-4">
        <div className="w-full flex flex-col items-center justify-center">
          <h1 className="font-mono text-2xl tracking-wide dark:text-white rounded-lg">
            <span className="flex flex-row items-center">
              <a href="https://osu.ppy.sh/" target="_blank" rel="noopener noreferrer">
                <img
                  src="/osu_logo.svg"
                  width="40"
                  height="40"
                  alt="osu-logo"
                  className="mr-2 ml-2"
                />
              </a>
              Stats Compare
            </span>
          </h1>
          <p className="dark:text-white text-xs md:text-lg font-mono flex flex-row items-center mt-2">
            Made by
            <a
              href="https://osu.ppy.sh/users/19744230"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2 mr-2 underline cursor-pointer"
            >
              MuttonIsTrash
            </a>
            ,
            <a
              href="https://osu.ppy.sh/users/26255171"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2 mr-2 underline cursor-pointer"
            >
              lufshii
            </a>
            and
            <a
              href="https://osu.ppy.sh/users/31477491"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2 mr-2 underline cursor-pointer"
            >
              JasoDerulo
            </a>
          </p>
        </div>

        <p
          id="search-warning"
          role="alert"
          className="text-red-400 font-mono tracking-wide w-full flex items-center justify-center min-h-[1.5rem]"
        >
          {warningMsg}
        </p>

        <div className="flex flex-col gap-6 w-full items-center">
          <SearchBar onSearch={getData} disableState={loadingState} />
          {users.length > 0 && (
            <button
              type="button"
              onClick={resetUsers}
              className="p-2 w-2xs bg-red-500 hover:bg-red-600 hover:shadow-lg hover:shadow-red-900 text-white rounded-lg font-mono cursor-pointer"
            >
              Reset
            </button>
          )}
          <div className="flex flex-col md:flex-row gap-8 w-full justify-center items-center">
            {users.slice(0, 2).map((user, idx) => (
              <UserStats
                key={`${user.username}-${idx}`}
                user={user}
                comparisonData={comparisons[idx]}
                resetUser={removeUser}
              />
            ))}
          </div>
        </div>
      </main>
      <footer className="w-screen mt-8 p-2 border-t text-center text-sm text-gray-500 dark:text-white">
        <p className="font-mono text-gray-500 dark:text-white">
          Osu Stats Compare v{version} | MIT Licensed | Icon by @myceliumjester (TikTok)
        </p>
      </footer>
    </div>
  );
}