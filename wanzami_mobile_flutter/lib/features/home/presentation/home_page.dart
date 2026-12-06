import 'dart:developer' as developer;

import 'package:flutter/material.dart';

import '../../../core/theme/callsheet_tokens.dart';
import '../../../core/theme/cs_skeletons.dart';
import '../../../core/theme/network_image_with_skeleton.dart';
import '../../../core/widgets/callsheet_kit.dart';
import '../../../core/widgets/cinema_identity.dart';
import '../../content/data/content_models.dart';
import '../../content/data/content_repository.dart';

/// Home — "the daily programme". Lights-on paper surface: premiere hero,
/// continue watching, on-air strip, and film-strip rails of the catalog.
class HomePage extends StatefulWidget {
  const HomePage({
    super.key,
    required this.repository,
    required this.onOpen,
    required this.profileId,
    this.onOpenSearch,
    this.onOpenProfile,
    this.refreshToken = 0,
  });

  final ContentRepository repository;
  final ValueChanged<MediaItem> onOpen;
  final String profileId;
  final VoidCallback? onOpenSearch;
  final VoidCallback? onOpenProfile;
  final int refreshToken;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePayload {
  const _HomePayload({
    required this.items,
    required this.liveEvents,
    required this.continueWatching,
  });

  final List<MediaItem> items;
  final List<LiveEvent> liveEvents;
  final List<ContinueWatchingItem> continueWatching;
}

class _HomePageState extends State<HomePage> {
  late Future<_HomePayload> _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  @override
  void didUpdateWidget(covariant HomePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.profileId != widget.profileId ||
        oldWidget.refreshToken != widget.refreshToken) {
      setState(() => _future = _load());
    }
  }

  Future<_HomePayload> _load() async {
    Future<List<T>> safeFetch<T>(
      String label,
      Future<List<T>> Function() call,
    ) async {
      try {
        return await call();
      } catch (error) {
        developer.log('Home $label fetch failed: $error', name: 'HomePage');
        return <T>[];
      }
    }

    final results = await Future.wait([
      safeFetch<MediaItem>('titles',
          () => widget.repository.fetchTitles(profileId: widget.profileId)),
      safeFetch<LiveEvent>('live events',
          () => widget.repository.fetchLiveEvents(profileId: widget.profileId)),
      safeFetch<ContinueWatchingItem>(
        'continue watching',
        () => widget.repository
            .fetchContinueWatching(profileId: widget.profileId),
      ),
    ]);
    return _HomePayload(
      items: results[0] as List<MediaItem>,
      liveEvents: results[1] as List<LiveEvent>,
      continueWatching: results[2] as List<ContinueWatchingItem>,
    );
  }

  void _openLiveAsItem(LiveEvent event) {
    widget.onOpen(
      MediaItem(
        id: event.id,
        title: event.title,
        description: event.status,
        type: 'LIVE',
        thumbnailUrl: event.thumbnailUrl ?? '',
        bannerUrl: event.thumbnailUrl ?? '',
        playbackUrl: event.playbackUrl,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      color: CsTokens.paper,
      child: FutureBuilder<_HomePayload>(
        future: _future,
        builder: (context, snapshot) {
          final loading = snapshot.connectionState == ConnectionState.waiting;
          final items = snapshot.data?.items ?? const <MediaItem>[];
          final live =
              snapshot.data?.liveEvents.where((e) => e.isLive).toList() ??
                  const <LiveEvent>[];
          final continueWatching =
              snapshot.data?.continueWatching ?? const <ContinueWatchingItem>[];

          return RefreshIndicator(
              color: CsTokens.brand,
              onRefresh: () async {
                final next = _load();
                setState(() => _future = next);
                await next;
              },
              child: CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  SliverPersistentHeader(
                    pinned: true,
                    delegate: _CsTopBarDelegate(
                      onOpenSearch: widget.onOpenSearch,
                      onOpenProfile: widget.onOpenProfile,
                    ),
                  ),
                  if (loading)
                    const SliverToBoxAdapter(child: _CsHomeSkeleton())
                  else if (items.isEmpty &&
                      continueWatching.isEmpty &&
                      live.isEmpty)
                    const SliverFillRemaining(
                      child: Center(
                        child: CsSlug(
                            'Your next story is on its way. Check your connection and try again.'),
                      ),
                    )
                  else
                    SliverToBoxAdapter(
                      child: _CsHomeBody(
                        items: items,
                        live: live,
                        continueWatching: continueWatching,
                        onOpen: widget.onOpen,
                        onOpenLive: _openLiveAsItem,
                      ),
                    ),
                ],
              ));
        },
      ),
    );
  }
}

class _CsHomeBody extends StatelessWidget {
  const _CsHomeBody(
      {required this.items,
      required this.live,
      required this.continueWatching,
      required this.onOpen,
      required this.onOpenLive});
  final List<MediaItem> items;
  final List<LiveEvent> live;
  final List<ContinueWatchingItem> continueWatching;
  final ValueChanged<MediaItem> onOpen;
  final ValueChanged<LiveEvent> onOpenLive;
  @override
  Widget build(BuildContext context) {
    final featured = items.isNotEmpty
        ? items.first
        : continueWatching.isNotEmpty
            ? continueWatching.first.item
            : null;
    final movies = items.where((e) => !e.isSeries).toList();
    final series = items.where((e) => e.isSeries).toList();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (featured != null)
        SizedBox(
            height:
                (MediaQuery.sizeOf(context).height - 192).clamp(400.0, 470.0),
            child: Stack(fit: StackFit.expand, children: [
              NetworkImageWithSkeleton(url: featured.bannerUrl),
              const DecoratedBox(
                  decoration: BoxDecoration(
                      gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                    Color(0x050C0D0F),
                    Color(0x400C0D0F),
                    CsTokens.paper
                  ],
                          stops: [
                    0,
                    .35,
                    1
                  ]))),
              Positioned(
                  left: 24,
                  right: 24,
                  bottom: 18,
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const CsSlug('IN THE SPOTLIGHT',
                            size: 10, color: CsTokens.brand),
                        const SizedBox(height: 10),
                        Text(featured.title,
                            maxLines: 3,
                            overflow: TextOverflow.ellipsis,
                            style: CsTokens.display(size: 38)),
                        const SizedBox(height: 10),
                        Text(
                            [
                              if (featured.releaseYear != null)
                                '${featured.releaseYear}',
                              ...featured.genres.take(2),
                              if (featured.durationLabel != null)
                                featured.durationLabel!
                            ].join('  ·  '),
                            style: CsTokens.mono(size: 12)),
                        const SizedBox(height: 12),
                        Text(featured.description,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: CsTokens.body.copyWith(fontSize: 13)),
                        const SizedBox(height: 20),
                        SizedBox(
                            width: double.infinity,
                            child: FilledButton.icon(
                                onPressed: () => onOpen(featured),
                                icon: const Icon(Icons.play_arrow_rounded),
                                label: Text(featured.isPpv
                                    ? 'Discover this film'
                                    : 'Explore this story'))),
                      ])),
            ])),
      if (continueWatching.isNotEmpty) ...[
        const _RailTitle('Continue watching'),
        SizedBox(
            height: 157,
            child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                scrollDirection: Axis.horizontal,
                itemCount: continueWatching.length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (_, i) {
                  final entry = continueWatching[i];
                  return SizedBox(
                      width: 220,
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SizedBox(
                                height: 124,
                                child: _StillCard(
                                    item: entry.item,
                                    onTap: () => onOpen(entry.item))),
                            LinearProgressIndicator(
                                value: entry.completionPercent
                                    .clamp(0, 1)
                                    .toDouble(),
                                color: CsTokens.brand,
                                backgroundColor: CsTokens.panel,
                                minHeight: 3),
                            const SizedBox(height: 8),
                            Text(entry.item.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style:
                                    CsTokens.bodyBold.copyWith(fontSize: 12)),
                          ]));
                })),
      ],
      if (items.isNotEmpty)
        _CinemaRail(
            title: 'Stories worth staying in for',
            items: items.take(12).toList(),
            onOpen: onOpen),
      if (movies.isNotEmpty)
        _CinemaRail(
            title: 'A world of cinema',
            items: movies.take(12).toList(),
            onOpen: onOpen),
      if (series.isNotEmpty)
        _CinemaRail(
            title: 'One more episode',
            items: series.take(12).toList(),
            onOpen: onOpen),
      if (live.isNotEmpty) ...[
        const _RailTitle('Happening live'),
        SizedBox(
            height: 140,
            child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                scrollDirection: Axis.horizontal,
                itemCount: live.length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (_, i) => Semantics(
                    button: true,
                    label: live[i].title,
                    child: GestureDetector(
                        onTap: () => onOpenLive(live[i]),
                        child: SizedBox(
                            width: 240,
                            child: CsBox(
                                child: Stack(fit: StackFit.expand, children: [
                              NetworkImageWithSkeleton(
                                  url: live[i].thumbnailUrl ?? ''),
                              const DecoratedBox(
                                  decoration: BoxDecoration(
                                      gradient: LinearGradient(
                                          begin: Alignment.topCenter,
                                          end: Alignment.bottomCenter,
                                          colors: [
                                    Colors.transparent,
                                    Color(0xDD000000)
                                  ]))),
                              const Positioned(
                                  top: 10, left: 10, child: CsSticker('Live')),
                              Positioned(
                                  left: 12,
                                  right: 12,
                                  bottom: 12,
                                  child: Text(live[i].title,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: CsTokens.bodyBold)),
                            ]))))))),
      ],
      const SizedBox(height: 40),
      const Center(child: CinemaWordmark(size: 17)),
      const SizedBox(height: 12),
      const Center(child: CsSlug('African stories. A global stage.', size: 12)),
      const SizedBox(height: 40),
    ]);
  }
}

class _RailTitle extends StatelessWidget {
  const _RailTitle(this.title);
  final String title;
  @override
  Widget build(BuildContext context) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 28, 20, 14),
      child: Text(title, style: CsTokens.display(size: 21)));
}

class _CinemaRail extends StatelessWidget {
  const _CinemaRail(
      {required this.title, required this.items, required this.onOpen});
  final String title;
  final List<MediaItem> items;
  final ValueChanged<MediaItem> onOpen;
  @override
  Widget build(BuildContext context) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _RailTitle(title),
        SizedBox(
            height: 173,
            child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                scrollDirection: Axis.horizontal,
                itemCount: items.length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (_, i) => SizedBox(
                    width: 235,
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                              height: 132,
                              child: _StillCard(
                                  item: items[i],
                                  onTap: () => onOpen(items[i]))),
                          const SizedBox(height: 9),
                          Text(items[i].title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: CsTokens.bodyBold.copyWith(fontSize: 13)),
                        ])))),
      ]);
}

class _StillCard extends StatelessWidget {
  const _StillCard({required this.item, required this.onTap});
  final MediaItem item;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
      button: true,
      label: item.title,
      child: GestureDetector(
          onTap: onTap,
          child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Stack(fit: StackFit.expand, children: [
                NetworkImageWithSkeleton(url: item.bannerUrl, decodeWidth: 480),
                if (item.isPpv)
                  const Positioned(
                      top: 8, left: 8, child: CsSticker('Premiere')),
              ]))));
}

class _CsTopBarDelegate extends SliverPersistentHeaderDelegate {
  _CsTopBarDelegate({this.onOpenSearch, this.onOpenProfile});
  final VoidCallback? onOpenSearch, onOpenProfile;
  @override
  double get minExtent => 96;
  @override
  double get maxExtent => 96;
  @override
  Widget build(
          BuildContext context, double shrinkOffset, bool overlapsContent) =>
      Container(
          height: maxExtent,
          color: CsTokens.paper,
          padding: const EdgeInsets.fromLTRB(20, 30, 100, 6),
          child: Row(children: [
            const Expanded(child: CinemaWordmark(size: 22)),
            IconButton(
                tooltip: 'Search movies and series',
                onPressed: onOpenSearch,
                icon: const Icon(Icons.search_rounded, color: CsTokens.ink)),
          ]));
  @override
  bool shouldRebuild(covariant _CsTopBarDelegate oldDelegate) =>
      oldDelegate.onOpenSearch != onOpenSearch;
}

class _CsHomeSkeleton extends StatelessWidget {
  const _CsHomeSkeleton();
  @override
  Widget build(BuildContext context) => Column(children: [
        const SizedBox(height: 430, child: CsCountdownSkeleton()),
        for (var i = 0; i < 2; i++)
          const Padding(
              padding: EdgeInsets.all(20),
              child: SizedBox(
                  height: 140,
                  child: Row(children: [
                    Expanded(child: CsDevelopingSkeleton()),
                    SizedBox(width: 12),
                    Expanded(child: CsDevelopingSkeleton()),
                  ]))),
      ]);
}
