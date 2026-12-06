import 'package:flutter/material.dart';
import '../../../core/theme/callsheet_tokens.dart';
import '../../../core/theme/cs_skeletons.dart';
import '../../../core/theme/network_image_with_skeleton.dart';
import '../../../core/widgets/callsheet_kit.dart';
import '../../content/data/content_models.dart';
import '../../content/data/content_repository.dart';

class CsBrowsePage extends StatefulWidget {
  const CsBrowsePage(
      {super.key,
      required this.repository,
      required this.profileId,
      required this.onOpen});
  final ContentRepository repository;
  final String profileId;
  final ValueChanged<MediaItem> onOpen;
  @override
  State<CsBrowsePage> createState() => _CsBrowsePageState();
}

class _CsBrowsePageState extends State<CsBrowsePage> {
  late Future<List<MediaItem>> _future;
  bool _showSeries = false;
  String? _genre;
  @override
  void initState() {
    super.initState();
    _future = widget.repository.fetchTitles(profileId: widget.profileId);
  }

  Future<void> _refresh() async {
    final next = widget.repository.fetchTitles(profileId: widget.profileId);
    setState(() => _future = next);
    await next;
  }

  @override
  Widget build(BuildContext context) => SafeArea(
      bottom: false,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const CsPageHeader(title: 'Discover'),
        Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: SegmentedButton<bool>(
              segments: const [
                ButtonSegment(value: false, label: Text('Movies')),
                ButtonSegment(value: true, label: Text('Series'))
              ],
              selected: {_showSeries},
              onSelectionChanged: (selection) => setState(() {
                _showSeries = selection.first;
                _genre = null;
              }),
              style: SegmentedButton.styleFrom(
                  selectedBackgroundColor: CsTokens.brand,
                  selectedForegroundColor: CsTokens.onBrand,
                  minimumSize: const Size(60, 48)),
            )),
        const SizedBox(height: 18),
        Expanded(
            child: FutureBuilder<List<MediaItem>>(
                future: _future,
                builder: (context, snapshot) {
                  final all = (snapshot.data ?? [])
                      .where((e) => e.isSeries == _showSeries)
                      .toList();
                  final genres = all.expand((e) => e.genres).toSet().toList()
                    ..sort();
                  final items = all
                      .where((e) => _genre == null || e.genres.contains(_genre))
                      .toList();
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return GridView.builder(
                        padding: const EdgeInsets.all(20),
                        itemCount: 6,
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                childAspectRatio: 1.3,
                                crossAxisSpacing: 12,
                                mainAxisSpacing: 20),
                        itemBuilder: (_, __) => const CsDevelopingSkeleton());
                  }
                  return Column(children: [
                    if (genres.isNotEmpty)
                      SizedBox(
                          height: 56,
                          child: ListView.separated(
                              scrollDirection: Axis.horizontal,
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 20),
                              itemCount: genres.length + 1,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(width: 8),
                              itemBuilder: (_, i) {
                                final value = i == 0 ? null : genres[i - 1];
                                return ChoiceChip(
                                    label: Text(value ?? 'All stories'),
                                    selected: _genre == value,
                                    onSelected: (_) =>
                                        setState(() => _genre = value),
                                    selectedColor: CsTokens.panel,
                                    labelStyle: TextStyle(
                                        color: _genre == value
                                            ? CsTokens.brand
                                            : CsTokens.ink),
                                    side: BorderSide(
                                        color: _genre == value
                                            ? CsTokens.brand
                                            : CsTokens.borderColor));
                              })),
                    Expanded(
                        child: RefreshIndicator(
                            onRefresh: _refresh,
                            child: items.isEmpty
                                ? ListView(
                                    physics:
                                        const AlwaysScrollableScrollPhysics(),
                                    padding: const EdgeInsets.all(32),
                                    children: [
                                        const SizedBox(height: 64),
                                        const Icon(Icons.local_movies_outlined,
                                            size: 42, color: CsTokens.brand),
                                        const SizedBox(height: 20),
                                        Text(
                                            snapshot.hasError
                                                ? 'Couldn’t load the stories.'
                                                : 'More stories are on the way.',
                                            textAlign: TextAlign.center,
                                            style: CsTokens.display(size: 24)),
                                        const SizedBox(height: 14),
                                        const Text(
                                            'Pull down to refresh, or explore another category.',
                                            textAlign: TextAlign.center,
                                            style: CsTokens.body),
                                      ])
                                : LayoutBuilder(
                                    builder: (context, constraints) {
                                    final columns =
                                        ((constraints.maxWidth - 40) / 300)
                                            .ceil()
                                            .clamp(1, 4);
                                    final cardWidth = (constraints.maxWidth -
                                            40 -
                                            (columns - 1) * 12) /
                                        columns;
                                    final captionHeight = 64 *
                                        MediaQuery.textScalerOf(context)
                                            .scale(1);
                                    return GridView.builder(
                                        physics:
                                            const AlwaysScrollableScrollPhysics(),
                                        padding: const EdgeInsets.fromLTRB(
                                            20, 10, 20, 30),
                                        itemCount: items.length,
                                        gridDelegate:
                                            SliverGridDelegateWithFixedCrossAxisCount(
                                                crossAxisCount: columns,
                                                mainAxisExtent:
                                                    cardWidth * 9 / 16 +
                                                        captionHeight,
                                                crossAxisSpacing: 12,
                                                mainAxisSpacing: 20),
                                        itemBuilder: (_, i) {
                                          final item = items[i];
                                          return Semantics(
                                              button: true,
                                              label: item.title,
                                              child: GestureDetector(
                                                  onTap: () =>
                                                      widget.onOpen(item),
                                                  child: Column(
                                                      crossAxisAlignment:
                                                          CrossAxisAlignment
                                                              .start,
                                                      children: [
                                                        AspectRatio(
                                                            aspectRatio: 16 / 9,
                                                            child: NetworkImageWithSkeleton(
                                                                url: item
                                                                    .bannerUrl,
                                                                borderRadius:
                                                                    BorderRadius
                                                                        .circular(
                                                                            10),
                                                                decodeWidth:
                                                                    360)),
                                                        const SizedBox(
                                                            height: 10),
                                                        Text(item.title,
                                                            maxLines: 1,
                                                            overflow:
                                                                TextOverflow
                                                                    .ellipsis,
                                                            style: CsTokens
                                                                .bodyBold
                                                                .copyWith(
                                                                    fontSize:
                                                                        13)),
                                                        const SizedBox(
                                                            height: 4),
                                                        Text(
                                                            item.genres
                                                                .take(2)
                                                                .join(' · '),
                                                            maxLines: 1,
                                                            overflow:
                                                                TextOverflow
                                                                    .ellipsis,
                                                            style:
                                                                CsTokens.mono(
                                                                    size: 10)),
                                                      ])));
                                        });
                                  }))),
                  ]);
                })),
      ]));
}
