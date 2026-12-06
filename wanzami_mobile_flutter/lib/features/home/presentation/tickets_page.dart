import 'package:flutter/material.dart';

import '../../../core/theme/callsheet_tokens.dart';
import '../../../core/theme/network_image_with_skeleton.dart';
import '../../../core/widgets/callsheet_kit.dart';
import '../../content/data/content_models.dart';
import '../../content/data/content_repository.dart';

/// My Tickets — the library as a stack of ADMITTED ticket stubs.
class TicketsPage extends StatefulWidget {
  const TicketsPage({
    super.key,
    required this.repository,
    required this.profileId,
    required this.onOpen,
  });

  final ContentRepository repository;
  final String profileId;
  final ValueChanged<MediaItem> onOpen;

  @override
  State<TicketsPage> createState() => _TicketsPageState();
}

class _TicketsPageState extends State<TicketsPage> {
  late Future<List<PpvTicket>> _future;

  @override
  void initState() {
    super.initState();
    _future = widget.repository.fetchMyPpvTickets(profileId: widget.profileId);
  }

  Future<void> _refresh() async {
    final next =
        widget.repository.fetchMyPpvTickets(profileId: widget.profileId);
    setState(() => _future = next);
    await next;
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      color: CsTokens.paper,
      child: SafeArea(
        bottom: false,
        child: FutureBuilder<List<PpvTicket>>(
          future: _future,
          builder: (context, snapshot) {
            final loading = snapshot.connectionState == ConnectionState.waiting;
            final failed = snapshot.hasError;
            final tickets = snapshot.data ?? const <PpvTicket>[];

            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                CsPageHeader(
                  title: 'My tickets',
                  chip: loading ? '···' : '${tickets.length} active',
                ),
                Expanded(
                  child: RefreshIndicator(
                    color: CsTokens.rust,
                    onRefresh: _refresh,
                    child: loading
                        ? const _TicketsSkeleton()
                        : ListView(
                            physics: const AlwaysScrollableScrollPhysics(),
                            padding: const EdgeInsets.fromLTRB(14, 16, 14, 110),
                            children: [
                              if (failed)
                                const _TicketsEmpty(
                                  slug: 'Unable to load your library',
                                  body:
                                      'We could not load your tickets. Pull down to try again.',
                                )
                              else if (tickets.isEmpty)
                                const _TicketsEmpty(
                                  slug: 'Your library starts here',
                                  body:
                                      'Films you have access to appear here, ready for your next movie night.',
                                )
                              else ...[
                                for (final ticket in tickets) ...[
                                  _TicketStub(
                                    ticket: ticket,
                                    onTap: () => widget.onOpen(ticket.item),
                                  ),
                                  const SizedBox(height: 16),
                                ],
                              ],
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.all(14),
                                decoration: BoxDecoration(
                                  border: Border.all(
                                    color: CsTokens.ink,
                                    width: 2,
                                    style: BorderStyle.solid,
                                  ),
                                ),
                                child: const Center(
                                  child: CsSlug(
                                    'Your purchased films, in one place',
                                    size: 10,
                                  ),
                                ),
                              ),
                            ],
                          ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _TicketStub extends StatelessWidget {
  const _TicketStub({required this.ticket, required this.onTap});
  final PpvTicket ticket;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
      button: true,
      label: ticket.item.title,
      child: GestureDetector(
          onTap: onTap,
          child: CsBox(
              color: CsTokens.panel,
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    AspectRatio(
                        aspectRatio: 16 / 9,
                        child: NetworkImageWithSkeleton(
                            url: ticket.item.bannerUrl, decodeWidth: 720)),
                    Padding(
                        padding: const EdgeInsets.all(18),
                        child: Row(children: [
                          Expanded(
                              child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                Text(ticket.item.title,
                                    style: CsTokens.display(size: 22)),
                                const SizedBox(height: 8),
                                Text(
                                    ticket.daysLeft == null
                                        ? 'Ready to watch'
                                        : '${ticket.daysLeft} days of access remaining',
                                    style: CsTokens.mono(size: 12)),
                              ])),
                          const SizedBox(width: 16),
                          const Icon(Icons.play_circle_fill_rounded,
                              color: CsTokens.brand, size: 38)
                        ])),
                  ]))));
}

class _TicketsEmpty extends StatelessWidget {
  const _TicketsEmpty({required this.slug, required this.body});

  final String slug;
  final String body;

  @override
  Widget build(BuildContext context) {
    return CsBox(
      color: CsTokens.panel,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CsSlug(slug),
          const SizedBox(height: 6),
          Text(body, style: CsTokens.body),
        ],
      ),
    );
  }
}

class _TicketsSkeleton extends StatelessWidget {
  const _TicketsSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(14, 16, 14, 110),
      children: [
        for (var i = 0; i < 3; i++) ...[
          Container(
            height: 76,
            decoration: BoxDecoration(
              color: CsTokens.panel,
              border: CsTokens.border(2),
            ),
          ),
          const SizedBox(height: 16),
        ],
      ],
    );
  }
}
