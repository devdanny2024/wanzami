import 'package:flutter/material.dart';

import '../../../core/theme/callsheet_tokens.dart';
import '../../../core/widgets/callsheet_kit.dart';
import '../../../core/widgets/cinema_identity.dart';
import '../../profile/data/profile_repository.dart';

/// Profile — "cast & crew": your account as a laminated crew card, profiles
/// as the who's-watching list, and sign-out as the wrap call.
class ProfilePage extends StatefulWidget {
  const ProfilePage({
    super.key,
    required this.onLogout,
    required this.profileRepository,
    required this.onDeleteAccount,
  });

  final VoidCallback onLogout;
  final ProfileRepository profileRepository;

  /// Calls the DELETE /user/account endpoint and clears the local session
  /// on success. Throws on failure — this widget owns showing that error.
  final Future<void> Function() onDeleteAccount;

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  bool _loading = true;
  bool _deleting = false;
  Map<String, dynamic> _me = const {};
  List<Map<String, dynamic>> _profiles = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final me = await widget.profileRepository.me();
      final profiles = await widget.profileRepository.profiles();
      if (mounted) {
        setState(() {
          _me = me;
          _profiles = profiles;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<String?> _promptName({required String title, String initial = ''}) {
    final c = TextEditingController(text: initial);
    return showDialog<String>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: CsTokens.paper,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(title.toUpperCase(), style: CsTokens.display(size: 22)),
        content: TextField(
          controller: c,
          style: const TextStyle(color: CsTokens.ink),
          cursorColor: CsTokens.ink,
          decoration: InputDecoration(
            hintText: 'Profile name',
            hintStyle: const TextStyle(color: CsTokens.mutedInk),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: CsTokens.side(2),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: CsTokens.side(2.5),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('CANCEL',
                style: CsTokens.mono(size: 12, color: CsTokens.mutedInk)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, c.text.trim()),
            child: Text('SAVE',
                style: CsTokens.mono(
                    size: 12, color: CsTokens.rust, weight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }

  Future<void> _addProfile() async {
    final name = await _promptName(title: 'New profile');
    if (name != null && name.isNotEmpty) {
      await widget.profileRepository.createProfile(name: name);
      await _load();
    }
  }

  Future<void> _renameProfile(Map<String, dynamic> p) async {
    final name = await _promptName(
        title: 'Rename', initial: (p['name'] ?? '').toString());
    if (name != null) {
      await widget.profileRepository
          .updateProfile((p['id']).toString(), name: name);
      await _load();
    }
  }

  Future<void> _deleteProfile(Map<String, dynamic> p) async {
    await widget.profileRepository.deleteProfile((p['id']).toString());
    await _load();
  }

  Future<bool> _confirmDeleteAccount() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: CsTokens.paper,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('DELETE ACCOUNT',
            style: CsTokens.display(size: 22, color: CsTokens.rust)),
        content: const Text(
          'This permanently deletes your Wanzami account. All profiles, '
          'watch history, and purchases are removed and cannot be recovered. '
          'This action cannot be undone.',
          style: TextStyle(color: CsTokens.inkSoft, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('CANCEL',
                style: CsTokens.mono(size: 12, color: CsTokens.mutedInk)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text('DELETE PERMANENTLY',
                style: CsTokens.mono(
                    size: 12, color: CsTokens.rust, weight: FontWeight.w700)),
          ),
        ],
      ),
    );
    return confirmed ?? false;
  }

  Future<void> _handleDeleteAccount() async {
    final confirmed = await _confirmDeleteAccount();
    if (!confirmed || _deleting) return;

    setState(() => _deleting = true);
    try {
      await widget.onDeleteAccount();
      // On success the app-level auth listener routes back to login; no
      // local navigation needed here.
    } catch (e) {
      if (mounted) {
        setState(() => _deleting = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not delete account: $e')),
        );
      }
    }
  }

  Future<void> _chooseAvatar(Map<String, dynamic> profile) async {
    const names = [
      'storyteller',
      'original',
      'visionary',
      'scene-stealer',
      'legend',
      'dreamer',
      'little-explorer',
      'little-star'
    ];
    final choice = await showModalBottomSheet<String>(
        context: context,
        isScrollControlled: true,
        builder: (context) => SafeArea(
            child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Find your character.',
                          style: CsTokens.display(size: 28)),
                      const SizedBox(height: 12),
                      const Text('A little Wanzami, a little you.',
                          style: CsTokens.body),
                      const SizedBox(height: 24),
                      GridView.count(
                          shrinkWrap: true,
                          crossAxisCount: 4,
                          mainAxisSpacing: 16,
                          crossAxisSpacing: 12,
                          children: names
                              .map((name) => Semantics(
                                  button: true,
                                  label: name.replaceAll('-', ' '),
                                  child: InkWell(
                                      onTap: () => Navigator.pop(context,
                                          '/avatars/wanzami/$name.png'),
                                      child: CinemaAvatar(
                                          name: name,
                                          avatarUrl:
                                              '/avatars/wanzami/$name.png',
                                          size: 68))))
                              .toList()),
                      const SizedBox(height: 16),
                      TextButton(
                          onPressed: () => Navigator.pop(context),
                          child: const Text('Cancel')),
                    ]))));
    if (choice == null) return;
    try {
      await widget.profileRepository
          .updateProfile(profile['id'].toString(), avatarUrl: choice);
      await _load();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
            content: Text('Could not save your avatar. Please try again.')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = (_me['user'] is Map<String, dynamic>)
        ? _me['user'] as Map<String, dynamic>
        : _me;
    final name =
        (user['name'] ?? user['displayName'] ?? 'Your account').toString();
    final email = (user['email'] ?? _me['email'] ?? '').toString();
    return Scaffold(
        body: SafeArea(
            bottom: false,
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const CsPageHeader(title: 'Your Wanzami'),
                  Expanded(
                      child: _loading
                          ? const Center(child: CircularProgressIndicator())
                          : RefreshIndicator(
                              onRefresh: _load,
                              child: ListView(
                                  padding:
                                      const EdgeInsets.fromLTRB(20, 10, 20, 32),
                                  physics:
                                      const AlwaysScrollableScrollPhysics(),
                                  children: [
                                    CsBox(
                                        color: CsTokens.panel,
                                        padding: const EdgeInsets.all(20),
                                        child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              const CsSlug('YOUR FRONT ROW',
                                                  color: CsTokens.brand,
                                                  size: 10),
                                              const SizedBox(height: 16),
                                              Text(name,
                                                  style: CsTokens.display(
                                                      size: 28)),
                                              const SizedBox(height: 8),
                                              Text(email, style: CsTokens.body),
                                            ])),
                                    const SizedBox(height: 32),
                                    Text('Make it yours.',
                                        style: CsTokens.display(size: 25)),
                                    const SizedBox(height: 8),
                                    const Text(
                                        'Different tastes. One home for every story.',
                                        style: CsTokens.body),
                                    const SizedBox(height: 20),
                                    for (final profile in _profiles)
                                      Padding(
                                          padding:
                                              const EdgeInsets.only(bottom: 12),
                                          child: CsBox(
                                              color: CsTokens.panel,
                                              padding: const EdgeInsets.all(14),
                                              child: Row(children: [
                                                Semantics(
                                                    button: true,
                                                    label:
                                                        'Change avatar for ${profile['name']}',
                                                    child: InkWell(
                                                        onTap: () =>
                                                            _chooseAvatar(
                                                                profile),
                                                        borderRadius:
                                                            BorderRadius.circular(
                                                                14),
                                                        child: CinemaAvatar(
                                                            name: (profile[
                                                                        'name'] ??
                                                                    '')
                                                                .toString(),
                                                            avatarUrl: profile[
                                                                    'avatarUrl']
                                                                ?.toString(),
                                                            kid: profile[
                                                                    'kidMode'] ==
                                                                true,
                                                            size: 56))),
                                                const SizedBox(width: 14),
                                                Expanded(
                                                    child: Column(
                                                        crossAxisAlignment:
                                                            CrossAxisAlignment
                                                                .start,
                                                        children: [
                                                      Text(
                                                          (profile['name'] ??
                                                                  'Profile')
                                                              .toString(),
                                                          style: CsTokens
                                                              .bodyBold),
                                                      const SizedBox(height: 4),
                                                      const CsSlug(
                                                          'Tap the portrait to change your avatar',
                                                          size: 10)
                                                    ])),
                                                PopupMenuButton<String>(
                                                    tooltip: 'Profile options',
                                                    onSelected: (value) =>
                                                        value == 'rename'
                                                            ? _renameProfile(
                                                                profile)
                                                            : _deleteProfile(
                                                                profile),
                                                    itemBuilder: (_) => const [
                                                          PopupMenuItem(
                                                              value: 'rename',
                                                              child: Text(
                                                                  'Rename')),
                                                          PopupMenuItem(
                                                              value: 'delete',
                                                              child: Text(
                                                                  'Delete profile'))
                                                        ]),
                                              ]))),
                                    const SizedBox(height: 4),
                                    OutlinedButton.icon(
                                        onPressed: _addProfile,
                                        icon: const Icon(Icons.add_rounded),
                                        label: const Text('Add a profile')),
                                    const SizedBox(height: 32),
                                    CsButton('Sign out',
                                        primary: false,
                                        expand: true,
                                        onTap: widget.onLogout),
                                    const SizedBox(height: 32),
                                    const Divider(),
                                    const SizedBox(height: 14),
                                    TextButton(
                                        onPressed: _deleting
                                            ? null
                                            : _handleDeleteAccount,
                                        child: Text(
                                            _deleting
                                                ? 'Deleting account…'
                                                : 'Delete my account',
                                            style: const TextStyle(
                                                color: Color(0xFFFF9A8A)))),
                                    const SizedBox(height: 24),
                                    const Center(
                                        child: CinemaWordmark(size: 18)),
                                    const SizedBox(height: 12),
                                    const Center(
                                        child: CsSlug(
                                            'Version 1.1.0 · Wanzami Entertainment',
                                            size: 10)),
                                  ]))),
                ])));
  }
}
