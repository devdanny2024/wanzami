import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../theme/callsheet_tokens.dart';

class CinemaWordmark extends StatelessWidget {
  const CinemaWordmark({super.key, this.size = 24, this.markOnly = false});
  final double size;
  final bool markOnly;
  @override
  Widget build(BuildContext context) => FittedBox(
      fit: BoxFit.scaleDown,
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Image.asset('assets/images/wanzami_logo.png',
            width: size * 1.4,
            height: size * 1.4,
            semanticLabel: markOnly ? 'Wanzami' : null),
        if (!markOnly) ...[
          const SizedBox(width: 10),
          Text('WANZAMI',
              style: TextStyle(
                  fontFamily: 'Inter',
                  fontSize: size,
                  color: CsTokens.ink,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -1))
        ],
      ]));
}

class CinemaWelcome extends StatefulWidget {
  const CinemaWelcome({super.key, required this.title, required this.subtitle});
  final String title, subtitle;
  @override
  State<CinemaWelcome> createState() => _CinemaWelcomeState();
}

class _CinemaWelcomeState extends State<CinemaWelcome>
    with WidgetsBindingObserver {
  VideoPlayerController? _chant;
  bool _playing = false;
  bool _starting = false;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  Future<void> _toggleChant() async {
    if (_starting) return;
    if (_playing) {
      await _chant?.pause();
      if (mounted) setState(() => _playing = false);
      return;
    }
    setState(() => _starting = true);
    try {
      final chant = _chant ??=
          VideoPlayerController.asset('assets/audio/wanzami-chant.mp3');
      if (!chant.value.isInitialized) await chant.initialize();
      if (!mounted) return;
      await chant.seekTo(Duration.zero);
      await chant.play();
      if (mounted) setState(() => _playing = true);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
            content: Text('The chant could not play. Please try again.')));
      }
    } finally {
      if (mounted) setState(() => _starting = false);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) {
      _chant?.pause();
      if (mounted) setState(() => _playing = false);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _chant?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
      height: 290,
      child: Stack(fit: StackFit.expand, children: [
        Image.asset('assets/images/ruin-hero.webp',
            fit: BoxFit.cover, alignment: Alignment.centerRight),
        const DecoratedBox(
            decoration: BoxDecoration(
                gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
              Color(0x600C0D0F),
              Color(0x300C0D0F),
              CsTokens.paper
            ],
                    stops: [
              0,
              .3,
              1
            ]))),
        const Positioned(
            top: 20,
            left: 24,
            right: 80,
            child: Align(
                alignment: Alignment.centerLeft,
                child: CinemaWordmark(size: 23))),
        Positioned(
            top: 12,
            right: 16,
            child: IconButton(
                tooltip: _playing ? 'Mute Wanzami chant' : 'Play Wanzami chant',
                onPressed: _starting ? null : _toggleChant,
                icon: Icon(
                    _playing
                        ? Icons.volume_up_rounded
                        : Icons.volume_off_outlined,
                    size: 20,
                    color: CsTokens.ink))),
        Positioned(
            bottom: 4,
            left: 24,
            right: 24,
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(widget.title, style: CsTokens.display(size: 35)),
              const SizedBox(height: 10),
              Text(widget.subtitle, style: CsTokens.body),
            ])),
      ]));
}

class CinemaAvatar extends StatelessWidget {
  const CinemaAvatar(
      {super.key,
      required this.name,
      this.avatarUrl,
      this.size = 64,
      this.kid = false});
  final String name;
  final String? avatarUrl;
  final double size;
  final bool kid;
  @override
  Widget build(BuildContext context) {
    final fallback = 'assets/images/${kid ? 'little-star' : 'storyteller'}.png';
    final local = avatarUrl?.startsWith('/avatars/wanzami/') == true
        ? 'assets/images/${avatarUrl!.split('/').last}'
        : fallback;
    return ClipRRect(
        borderRadius: BorderRadius.circular(size * .24),
        child: SizedBox(
            width: size,
            height: size,
            child: avatarUrl != null && avatarUrl!.startsWith('https://')
                ? Image.network(avatarUrl!,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) =>
                        Image.asset(local, fit: BoxFit.cover))
                : Image.asset(local, fit: BoxFit.cover)));
  }
}
