'use client';

import { useEffect, useRef, useState } from "react";
import { HomePage } from "@/components/HomePage";
import { PremiereGate } from "@/components/cinema/PremiereSplash";
import { HomeSkeleton } from "@/components/Skeletons";
import {
  fetchTitles,
  fetchPopularity,
  fetchContinueWatching,
  fetchBecauseYouWatched,
  fetchForYou,
  fetchLiveEvents,
  fetchMyPpvTitles,
  resolveCdnImageUrl,
} from "@/lib/contentClient";
import { MovieData } from "@/components/MovieCard";

export default function HomeRoute() {
  const [catalogMovies, setCatalogMovies] = useState<MovieData[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [top10, setTop10] = useState<MovieData[]>([]);
  const [top10Series, setTop10Series] = useState<MovieData[]>([]);
  const [trending, setTrending] = useState<MovieData[]>([]);
  const [trendingSeries, setTrendingSeries] = useState<MovieData[]>([]);
  const [continueWatchingItems, setContinueWatchingItems] = useState<any[]>([]);
  const [becauseYouWatchedItems, setBecauseYouWatchedItems] = useState<any[]>([]);
  const [forYouItems, setForYouItems] = useState<MovieData[]>([]);
  const [originals, setOriginals] = useState<MovieData[]>([]);
  const [newNoteworthy, setNewNoteworthy] = useState<MovieData[]>([]);
  const [hiddenGems, setHiddenGems] = useState<MovieData[]>([]);
  const [freshForYou, setFreshForYou] = useState<MovieData[]>([]);
  const [similarToLikes, setSimilarToLikes] = useState<MovieData[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const [recsError, setRecsError] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<any[]>([]);
  const ownedSyncKey = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadTitles = async () => {
      try {
        setCatalogLoading(true);
        setCatalogError(null);
        const storedCountry = typeof window !== "undefined" ? localStorage.getItem("countryCode") : null;
        const titles = await fetchTitles(storedCountry ?? "NG");
        if (!isMounted) return;
        const mapped = titles
          .filter((t) => !t.archived)
          .map((title, idx) => {
            const numericId = Number(title.id);
            const safeId = Number.isNaN(numericId) ? Date.now() + idx : numericId;
            const fallbackImage = "https://placehold.co/600x900/111111/FD7E14?text=Wanzami";
            const primaryGenre = title.genres?.[0];
            const displayRating = title.maturityRating ?? "PG";
            return {
              id: safeId,
              backendId: title.id,
              title: title.name,
              image: resolveCdnImageUrl(title.thumbnailUrl || title.posterUrl || fallbackImage),
              description: title.description,
              rating: displayRating,
              type: title.type,
              genres: title.genres,
              runtimeMinutes: title.runtimeMinutes ?? 0,
              trailerUrl: title.trailerUrl,
              posterUrl: title.posterUrl,
              thumbnailUrl: title.thumbnailUrl,
              maturityRating: title.maturityRating,
              isPpv: title.isPpv ?? false,
              hasAccess: title.isPpv === false,
              ppvPriceNaira: title.ppvPriceNaira ?? undefined,
              ppvCurrency: title.ppvCurrency ?? undefined,
              genre: primaryGenre,
              isOriginal: title.isOriginal ?? false,
              availability: title.availability,
              availableFrom: title.availableFrom,
              leavingAt: title.leavingAt,
              assetVersions: title.assetVersions,
            } as MovieData;
          });
        setCatalogMovies(mapped);
      } catch (err: any) {
        // Ignore aborts from route changes / React re-renders so we don't
        // show scary errors like "signal is aborted without reason".
        if (err?.name === "AbortError") {
          if (isMounted) setCatalogError(null);
          return;
        }
        const msg = err?.message ?? "Failed to load catalog";
        if (isMounted) setCatalogError(msg);
      } finally {
        if (isMounted) setCatalogLoading(false);
      }
    };
    void loadTitles();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const accessToken = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
    const profileId = typeof window !== "undefined" ? localStorage.getItem("activeProfileId") : null;
    if (!accessToken || catalogMovies.length === 0) return;
    const key = `${accessToken}:${profileId ?? ""}`;
    if (ownedSyncKey.current === key) return;
    ownedSyncKey.current = key;

    const syncOwned = async () => {
      try {
        const data = await fetchMyPpvTitles({ accessToken, profileId });
        const ownedIds = new Set<string>(
          (data?.activePurchases ?? [])
            .map((p) => p.title?.id)
            .filter((id): id is NonNullable<typeof id> => id !== null && id !== undefined)
            .map((id) => String(id))
        );

        if (typeof window !== "undefined") {
          try {
            const existing = JSON.parse(
              window.localStorage.getItem("wanzami:ppvOwned") ?? "[]"
            ) as string[];
            const merged = Array.from(new Set([...existing, ...ownedIds]));
            window.localStorage.setItem("wanzami:ppvOwned", JSON.stringify(merged));
          } catch {
            // ignore storage errors
          }
        }

        setCatalogMovies((prev) => {
          let changed = false;
          const next = prev.map((m) => {
            const keyId = String(m.backendId ?? m.id);
            if (ownedIds.has(keyId) && !m.hasAccess) {
              changed = true;
              return { ...m, hasAccess: true, isOwned: true };
            }
            return m;
          });
          return changed ? next : prev;
        });
      } catch (err) {
        // non-blocking; keep catalog as-is
      }
    };

    void syncOwned();
  }, [catalogMovies.length]);

  useEffect(() => {
    let isMounted = true;
    const loadRecs = async () => {
      const accessToken = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
      const profileId = typeof window !== "undefined" ? localStorage.getItem("activeProfileId") : null;
      if (!accessToken) return;
      try {
        setRecsLoading(true);
        setRecsError(null);

          const cw = await fetchContinueWatching(accessToken, profileId ?? undefined);
          if (isMounted) {
            const rawItems = (cw.items ?? []) as any[];
            const cwMapped: MovieData[] = [];
            const fallbackImage = "https://placehold.co/600x900/111111/FD7E14?text=Wanzami";
            let localProgress: Record<
              string,
              {
                completionPercent?: number;
                positionSec?: number;
                durationSec?: number;
                updatedAt?: number;
              }
            > = {};

            if (typeof window !== "undefined") {
              try {
                const raw = window.localStorage.getItem("wanzami:cw-progress");
                if (raw && typeof raw === "string") {
                  localProgress = JSON.parse(raw) as typeof localProgress;
                }
              } catch {
                localProgress = {};
              }
            }

            const buildLocalFallback = () => {
              return Object.entries(localProgress).flatMap(([backendId, progress]) => {
                const match = catalogMovies.find((m) => String(m.backendId) === String(backendId));
                if (!match) return [];
                const completion = typeof progress.completionPercent === "number" ? progress.completionPercent : 0.1;
                return [
                  {
                    ...match,
                    completionPercent: completion,
                    resumePositionSec:
                      typeof progress.positionSec === "number" ? progress.positionSec : match.resumePositionSec,
                  },
                ];
              });
            };

            rawItems.forEach((item, idx) => {
              const backendIdRaw = item.titleId ?? item.id;
              if (!backendIdRaw) return;
              const backendId = String(backendIdRaw);

              const match = catalogMovies.find((m) => m.backendId === backendId);

              const completion =
                typeof item.completionPercent === "number"
                  ? item.completionPercent
                  : typeof item.progressPercent === "number"
                  ? item.progressPercent
                  : typeof item.percent_complete === "number"
                  ? item.percent_complete
                  : undefined;
              const local = localProgress[String(backendId)];
              const localCompletion =
                typeof local?.completionPercent === "number"
                  ? Math.max(0, Math.min(1, local.completionPercent))
                  : undefined;
              const mergedCompletion =
                typeof completion === "number" && typeof localCompletion === "number"
                  ? Math.max(0, Math.min(1, Math.max(completion, localCompletion)))
                  : typeof completion === "number"
                  ? Math.max(0, Math.min(1, completion))
                  : localCompletion;

              const localPosition =
                typeof local?.positionSec === "number" && Number.isFinite(local.positionSec) && local.positionSec > 0
                  ? local.positionSec
                  : undefined;
              const localDuration =
                typeof local?.durationSec === "number" && Number.isFinite(local.durationSec) && local.durationSec > 0
                  ? local.durationSec
                  : undefined;

              // Try to find a resume position in seconds, preferring an explicit
              // position from the backend, then local last-known position, then
              // falling back to completion percent + duration when available.
              const runtimeMinutes =
                (match?.runtimeMinutes as number | null | undefined) ??
                (item.runtimeMinutes as number | null | undefined) ??
                null;
              let resumePositionSec: number | undefined;
              if (typeof item.positionSec === "number") {
                resumePositionSec = item.positionSec;
              } else if (typeof item.resumePositionSec === "number") {
                resumePositionSec = item.resumePositionSec;
              } else if (typeof item.lastPositionSec === "number") {
                resumePositionSec = item.lastPositionSec;
              } else if (typeof item.metadata?.positionSec === "number") {
                resumePositionSec = item.metadata.positionSec;
              } else if (typeof localPosition === "number") {
                resumePositionSec = localPosition;
              } else if (typeof mergedCompletion === "number" && runtimeMinutes && runtimeMinutes > 0) {
                resumePositionSec = mergedCompletion * (runtimeMinutes * 60);
              } else if (typeof mergedCompletion === "number" && typeof localDuration === "number") {
                resumePositionSec = mergedCompletion * localDuration;
              }

              if (match) {
                cwMapped.push({
                  ...match,
                  completionPercent: mergedCompletion ?? completion ?? match.completionPercent,
                  // used only for client-side sorting; stripped after
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  ...(local?.updatedAt ? ({ __localUpdatedAt: local.updatedAt } as any) : {}),
                  resumePositionSec: resumePositionSec ?? match.resumePositionSec,
                });
              } else {
                cwMapped.push({
                  id: Number(backendId) || Date.now() + idx,
                  backendId,
                  title: item.name ?? `Title ${backendId}`,
                  image: resolveCdnImageUrl(item.thumbnailUrl || item.posterUrl || fallbackImage),
                  type: (item.type as any) ?? "MOVIE",
                  runtimeMinutes,
                  genres: item.genres,
                  maturityRating: item.maturityRating ?? "PG",
                  isOriginal: item.isOriginal ?? false,
                  completionPercent: mergedCompletion ?? completion,
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  ...(local?.updatedAt ? ({ __localUpdatedAt: local.updatedAt } as any) : {}),
                  resumePositionSec,
                } as MovieData);
              }
            });

            const sortedCw = cwMapped
              .slice()
              // sort by local updatedAt when available so the last
              // watched title appears first even if the backend
              // snapshot lags briefly.
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              .sort((a: any, b: any) => {
                const aTs = typeof a.__localUpdatedAt === "number" ? a.__localUpdatedAt : 0;
                const bTs = typeof b.__localUpdatedAt === "number" ? b.__localUpdatedAt : 0;
                return bTs - aTs;
              })
              // strip helper field before storing
              .map((item: any) => {
                const { __localUpdatedAt, ...rest } = item;
                return rest;
              });

            const localFallback = sortedCw.length === 0 ? buildLocalFallback() : [];
            setContinueWatchingItems(sortedCw.length > 0 ? sortedCw : localFallback);
        }

        const [top10Res, trendingRes, top10SeriesRes, trendingSeriesRes, forYouRes, liveRes] =
          await Promise.all([
            fetchPopularity({ type: "MOVIE", window: "DAILY" }),
            fetchPopularity({ type: "MOVIE", window: "TRENDING" }),
            fetchPopularity({ type: "SERIES", window: "DAILY" }),
            fetchPopularity({ type: "SERIES", window: "TRENDING" }),
            fetchForYou(accessToken, profileId ?? undefined),
            fetchLiveEvents(accessToken),
          ]);

        // Helper that can handle both popularity snapshots ({ titleId })
        // and recommendation payloads ({ id, name, ... }).
        // We only surface items that have a matching title in the
        // current catalog so the UI never shows "ghost" titles that
        // no longer exist in the backend.
        const mapItems = (
          items: Array<
            {
              titleId?: string;
              id?: string;
              name?: string;
              posterUrl?: string | null;
              thumbnailUrl?: string | null;
              type?: string;
              runtimeMinutes?: number | null;
              genres?: string[];
              maturityRating?: string | null;
              isOriginal?: boolean | null;
            }
          > = [],
        ) => {
          const mapped: MovieData[] = [];

          items.forEach((item, idx) => {
            const backendIdRaw = item.titleId ?? item.id;
            if (!backendIdRaw) return;
            const backendId = String(backendIdRaw);

            const match = catalogMovies.find((m) => m.backendId === backendId);
            if (match) {
              mapped.push(match);
            }
          });
          return mapped;
        };

        if (isMounted) {
          const becauseRaw = (await fetchBecauseYouWatched(accessToken, profileId ?? undefined)).items ?? [];
          const becauseMapped = mapItems(becauseRaw as any[]);
          setBecauseYouWatchedItems(becauseMapped);

          setTop10(mapItems(top10Res.items ?? []));
          setTrending(mapItems(trendingRes.items ?? []));
          setTop10Series(mapItems(top10SeriesRes.items ?? []));
          setTrendingSeries(mapItems(trendingSeriesRes.items ?? []));
          const fyItems = mapItems((forYouRes?.items as any[]) ?? []);
          setForYouItems(fyItems);

          const originalsList = catalogMovies.filter((m) => m.isOriginal).slice(0, 18);
          setOriginals(originalsList);

          const byRecency = [...catalogMovies]
            .filter((m) => m.createdAt)
            .sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
          setNewNoteworthy(byRecency.slice(0, 18));

          // Hidden gems: not in top10/trending sets and take lower popularity slice
          const popularityIds = new Set<string>([
            ...((top10Res.items ?? []).map((i: any) => String(i.titleId))),
            ...((trendingRes.items ?? []).map((i: any) => String(i.titleId))),
            ...((top10SeriesRes.items ?? []).map((i: any) => String(i.titleId))),
            ...((trendingSeriesRes.items ?? []).map((i: any) => String(i.titleId))),
          ]);
          const hidden = catalogMovies
            .filter((m) => !popularityIds.has(String(m.backendId)))
            .slice(0, 18);
          setHiddenGems(hidden);

          // Fresh for you: random shuffle of catalog minus seen ids
          const shuffled = [...catalogMovies].sort(() => Math.random() - 0.5);
          setFreshForYou(shuffled.slice(0, 18));

          // Similar to likes: reuse because-you-watched anchors list
          setSimilarToLikes(becauseMapped);
          setLiveEvents(liveRes ?? []);
        }
      } catch (err: any) {
        const message = err?.name === "AbortError" ? "Recommendations timed out" : err?.message ?? "Failed to load recommendations";
        if (isMounted) setRecsError(message);
      } finally {
        if (isMounted) setRecsLoading(false);
      }
    };

    // Initial load
    void loadRecs();

    // Re-load recs (including Continue Watching) whenever the window/tab
    // becomes active again so that when a user returns from the player via
    // Back, the home page immediately reflects the latest progress.
    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void loadRecs();
      }
    };
    const handleFocus = () => {
      void loadRecs();
    };

    if (typeof window !== "undefined") {
      window.addEventListener("focus", handleFocus);
      document.addEventListener("visibilitychange", handleVisibility);
    }

    return () => {
      isMounted = false;
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", handleFocus);
        document.removeEventListener("visibilitychange", handleVisibility);
      }
    };
  }, [catalogMovies]);

  const handleMovieClick = async (movie: any) => {
    const targetId = movie?.backendId ?? movie?.id;
    if (targetId) {
      window.location.href = `/title/${targetId}`;
    }
  };

  const handlePlayClick = (movie: any) => {
    const targetId = movie?.backendId ?? movie?.id;
    if (targetId) {
      window.location.href = `/player/${targetId}`;
    }
  };

  const handleResumeClick = (movie: any) => {
    const targetId = movie?.backendId ?? movie?.id;
    if (targetId) {
      const resume = (movie as any)?.resumePositionSec;
      if (typeof resume === "number" && resume > 0) {
        const safe = Math.max(0, Math.floor(resume));
        window.location.href = `/player/${targetId}?startTime=${safe}`;
      } else {
        window.location.href = `/player/${targetId}`;
      }
    }
  };

  return (
    <PremiereGate>
    <div className="min-h-screen bg-background">
      {catalogLoading ? (
        <HomeSkeleton />
      ) : (
        <HomePage
          onMovieClick={handleMovieClick}
          onContinueClick={handleResumeClick}
          movies={catalogMovies}
          loading={catalogLoading}
          error={catalogError}
          top10={top10}
          top10Series={top10Series}
          trending={trending}
          trendingSeries={trendingSeries}
          continueWatching={continueWatchingItems}
          becauseYouWatched={becauseYouWatchedItems}
          forYouItems={forYouItems}
          originals={originals}
          newNoteworthy={newNoteworthy}
          hiddenGems={hiddenGems}
          freshForYou={freshForYou}
          similarToLikes={similarToLikes}
          recsLoading={recsLoading}
          recsError={recsError}
          liveEvents={liveEvents}
          showGenreRows={false}
        />
      )}
    </div>
    </PremiereGate>
  );
}
