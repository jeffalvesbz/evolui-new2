import React from 'react';
import {
  ArrowDownIcon as ArrowDown,
  ArrowLeftIcon as ArrowLeft,
  ArrowRightIcon as ArrowRight,
  ArrowUpIcon as ArrowUp,
  ArrowsClockwiseIcon as ArrowsClockwise,
  ArrowsInSimpleIcon as ArrowsInSimple,
  ArrowsOutSimpleIcon as ArrowsOutSimple,
  BellIcon as Bell,
  BookBookmarkIcon as BookBookmark,
  BookOpenTextIcon as BookOpenText,
  BrainIcon as Brain,
  CalendarBlankIcon as CalendarBlank,
  CalendarCheckIcon as CalendarCheck,
  CalendarDotsIcon as CalendarDots,
  CameraIcon as Camera,
  CardsThreeIcon as CardsThree,
  CaretDownIcon as CaretDown,
  CaretLeftIcon as CaretLeft,
  CaretRightIcon as CaretRight,
  CaretUpIcon as CaretUp,
  ChartBarIcon as ChartBar,
  ChatCircleIcon as ChatCircle,
  CheckIcon as Check,
  CheckCircleIcon as CheckCircle,
  CircleDashedIcon as CircleDashed,
  CircleNotchIcon as CircleNotch,
  ClockIcon as Clock,
  ClockCounterClockwiseIcon as ClockCounterClockwise,
  CreditCardIcon as CreditCard,
  CrosshairIcon as Crosshair,
  CrownIcon as Crown,
  DotsSixVerticalIcon as DotsSixVertical,
  DotsThreeIcon as DotsThree,
  DownloadSimpleIcon as DownloadSimple,
  EnvelopeSimpleIcon as EnvelopeSimple,
  ExamIcon as Exam,
  EyeIcon as Eye,
  EyeSlashIcon as EyeSlash,
  FilePlusIcon as FilePlus,
  FlameIcon as Flame,
  FloppyDiskIcon as FloppyDisk,
  FunnelSimpleIcon as FunnelSimple,
  GearSixIcon as GearSix,
  GiftIcon as Gift,
  HouseIcon as House,
  LightningIcon as Lightning,
  LinkSimpleIcon as LinkSimple,
  ListIcon as List,
  ListChecksIcon as ListChecks,
  LockSimpleIcon as LockSimple,
  MagicWandIcon as MagicWand,
  MagnifyingGlassIcon as MagnifyingGlass,
  MedalIcon as Medal,
  MinusIcon as Minus,
  MoonIcon as Moon,
  NotebookIcon as Notebook,
  PathIcon as Path,
  PauseIcon as Pause,
  PenNibIcon as PenNib,
  PencilSimpleIcon as PencilSimple,
  PlayIcon as Play,
  PlayCircleIcon as PlayCircle,
  PlusIcon as Plus,
  PlusCircleIcon as PlusCircle,
  PulseIcon as Pulse,
  ScrollIcon as Scroll,
  ShieldCheckIcon as ShieldCheck,
  SignOutIcon as SignOut,
  SlidersHorizontalIcon as SlidersHorizontal,
  SpeakerHighIcon as SpeakerHigh,
  SpeakerSlashIcon as SpeakerSlash,
  SquaresFourIcon as SquaresFour,
  StarIcon as Star,
  StopCircleIcon as StopCircle,
  SunIcon as Sun,
  TagIcon as Tag,
  TargetIcon as Target,
  ThumbsUpIcon as ThumbsUp,
  TimerIcon as Timer,
  TrashIcon as Trash,
  TrendUpIcon as TrendUp,
  UploadSimpleIcon as UploadSimple,
  UserIcon as User,
  UserCheckIcon as UserCheck,
  UserMinusIcon as UserMinus,
  UserPlusIcon as UserPlus,
  UsersIcon as Users,
  WarningIcon as Warning,
  WarningCircleIcon as WarningCircle,
  WifiHighIcon as WifiHigh,
  WifiSlashIcon as WifiSlash,
  XIcon as X,
  XCircleIcon as XCircle,
  type Icon,
  type IconWeight,
} from '@phosphor-icons/react';

// Ícones do app: Phosphor (github.com/phosphor-icons/react).
// Os nomes exportados descrevem o uso antigo; troque o desenho aqui e ele muda no app todo.
export type IconProps = { className?: string; weight?: IconWeight };

const icone = (Desenho: Icon): React.FC<IconProps> => ({ className, weight = 'regular' }) => (
  <Desenho size={24} weight={weight} className={className} aria-hidden />
);

export const LayoutGridIcon = icone(SquaresFour);
export const ClipboardListIcon = icone(Path);
export const RepeatIcon = icone(ArrowsClockwise);
export const LandmarkIcon = icone(Scroll);
export const BarChart3Icon = icone(ChartBar);
export const LayersIcon = icone(CardsThree);
export const BookCopyIcon = icone(Notebook);
export const HistoryIcon = icone(ClockCounterClockwise);
export const FileTextIcon = icone(Exam);
export const UploadIcon = icone(UploadSimple);
export const DownloadIcon = icone(DownloadSimple);
export const BellIcon = icone(Bell);
export const MoonIcon = icone(Moon);
export const PlusCircleIcon = icone(PlusCircle);
export const CheckCircle2Icon = icone(CheckCircle);
export const SparklesIcon = icone(MagicWand);
export const CalendarDaysIcon = icone(CalendarDots);
export const ArrowRightIcon = icone(ArrowRight);
export const TargetIcon = icone(Crosshair);
export const FlameIcon = icone(Flame);
export const PlayCircleIcon = icone(PlayCircle);
export const EyeIcon = icone(Eye);
export const EyeOffIcon = icone(EyeSlash);
export const MailIcon = icone(EnvelopeSimple);
export const LockIcon = icone(LockSimple);
export const UserIcon = icone(User);
export const BookOpenIcon = icone(BookOpenText);
export const SunIcon = icone(Sun);
export const FootprintsIcon = icone(Path);
export const CircleDashedIcon = icone(CircleDashed);
export const PlusIcon = icone(Plus);
export const ChevronLeftIcon = icone(CaretLeft);
export const ChevronRightIcon = icone(CaretRight);
export const EllipsisIcon = icone(DotsThree);
export const ChevronDownIcon = icone(CaretDown);
export const ChevronUpIcon = icone(CaretUp);
export const ClockIcon = icone(Clock);
export const CircleCheckIcon = icone(CheckCircle);
export const PlayIcon = icone(Play);
export const PauseIcon = icone(Pause);
export const StopCircleIcon = icone(StopCircle);
export const XIcon = icone(X);
export const Trash2Icon = icone(Trash);
export const SaveIcon = icone(FloppyDisk);
export const FilePlus2Icon = icone(FilePlus);
export const EditIcon = icone(PencilSimple);
export const BookOpenCheckIcon = icone(BookBookmark);
export const CalendarClockIcon = icone(CalendarCheck);
export const ActivityIcon = icone(Pulse);
export const RefreshCwIcon = icone(ArrowsClockwise);
export const WifiIcon = icone(WifiHigh);
export const WifiOffIcon = icone(WifiSlash);
export const AlertCircleIcon = icone(WarningCircle);
export const TrendingUpIcon = icone(TrendUp);
export const FilterIcon = icone(FunnelSimple);
export const ZapIcon = icone(Lightning);
export const SearchIcon = icone(MagnifyingGlass);
export const TagIcon = icone(Tag);
export const TrophyIcon = icone(ListChecks);
export const StarIcon = icone(Star);
export const AlertTriangleIcon = icone(Warning);
export const ArrowUpIcon = icone(ArrowUp);
export const ArrowDownIcon = icone(ArrowDown);
export const ExpandIcon = icone(ArrowsOutSimple);
export const MinimizeIcon = icone(ArrowsInSimple);
export const CheckIcon = icone(Check);
export const SettingsIcon = icone(GearSix);
export const PencilRulerIcon = icone(PenNib);
export const CameraIcon = icone(Camera);
export const MedalIcon = icone(Medal);
export const UsersIcon = icone(Users);
export const UserPlusIcon = icone(UserPlus);
export const UserCheckIcon = icone(UserCheck);
export const UserXIcon = icone(UserMinus);
export const LogOutIcon = icone(SignOut);
export const MenuIcon = icone(List);
export const GripVerticalIcon = icone(DotsSixVertical);
export const MinimizePanelIcon = icone(Minus);
export const CreditCardIcon = icone(CreditCard);
export const XCircleIcon = icone(XCircle);
export const ArrowLeftIcon = icone(ArrowLeft);
export const LinkIcon = icone(LinkSimple);
export const LoaderIcon = icone(CircleNotch);
export const BrainIcon = icone(Brain);
export const CrownIcon = icone(Crown);
export const ShieldCheckIcon = icone(ShieldCheck);
export const BrainCircuitIcon = icone(Brain);
export const CalendarIcon = icone(CalendarBlank);
export const MessageCircleIcon = icone(ChatCircle);
export const GiftIcon = icone(Gift);
export const LayoutDashboardIcon = icone(SquaresFour);
export const TimerIcon = icone(Timer);
export const Volume2Icon = icone(SpeakerHigh);
export const VolumeXIcon = icone(SpeakerSlash);
export const ThumbsUpIcon = icone(ThumbsUp);
export const HomeIcon = icone(House);
export const SlidersIcon = icone(SlidersHorizontal);
export const ProgressIcon = icone(Target);
