import React from 'react';
import type { IconType } from 'react-icons';
import {
  HiOutlineStar,
  HiOutlineHeart,
  HiHeart,
  HiOutlineBookmark,
  HiOutlineCalendar,
  HiOutlineCalendarDays,
  HiOutlineChatBubbleLeftRight,
  HiOutlineBookOpen,
  HiOutlineChartBar,
  HiOutlineCog6Tooth,
  HiOutlineBell,
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlineBars3,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineChevronDown,
  HiOutlineEllipsisHorizontal,
  HiOutlineUser,
  HiOutlineUsers,
  HiOutlineHome,
  HiOutlineGlobeAlt,
  HiOutlineLockClosed,
  HiOutlineBolt,
  HiOutlinePaperClip,
  HiOutlineFaceSmile,
  HiOutlineShare,
  HiOutlinePhoto,
  HiOutlineDocumentText,
  HiOutlineTrash,
  HiOutlineVideoCamera,
  HiOutlinePhone,
  HiOutlineMapPin,
  HiOutlineAcademicCap,
  HiOutlineClock,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineXMark,
  HiOutlineEnvelope,
  HiOutlineQuestionMarkCircle,
  HiOutlineShieldCheck,
  HiOutlineSun,
  HiOutlineMoon,
  HiOutlineComputerDesktop,
  HiOutlinePaintBrush,
  HiOutlineNoSymbol,
  HiOutlineCheck,
  HiOutlinePaperAirplane,
  HiOutlinePencilSquare,
  HiOutlineCamera,
  HiOutlineFlag,
  HiBookmark,
  HiOutlineSparkles,
  HiOutlineArchiveBox,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineArrowDownTray,
  HiOutlineInformationCircle,
  HiOutlinePlay,
  HiOutlinePause,
  HiOutlineArrowPath,
} from 'react-icons/hi2';
import { LuBrain, LuFilter, LuUserPlus, LuUserMinus, LuUserCheck, LuMic, LuCrown } from 'react-icons/lu';
import { HiOutlineUserPlus, HiOutlinePlusCircle } from 'react-icons/hi2';
import { FaWhatsapp } from 'react-icons/fa';

export type IconName =
  | 'star'
  | 'heart'
  | 'heart-filled'
  | 'like'
  | 'like-filled'
  | 'bookmark'
  | 'calendar'
  | 'calendar-days'
  | 'comment'
  | 'chat'
  | 'message'
  | 'book-open'
  | 'chart'
  | 'cog'
  | 'bell'
  | 'search'
  | 'plus'
  | 'bars'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'ellipsis-h'
  | 'user'
  | 'users'
  | 'users-plus'
  | 'group-add'
  | 'plus-circle'
  | 'user-group'
  | 'brain'
  | 'filter'
  | 'user-plus'
  | 'user-minus'
  | 'user-check'
  | 'home'
  | 'globe'
  | 'lock'
  | 'bolt'
  | 'paperclip'
  | 'smile'
  | 'face-smile'
  | 'share'
  | 'image'
  | 'file-text'
  | 'trash'
  | 'video'
  | 'phone'
  | 'map-pin'
  | 'graduation-cap'
  | 'clock'
  | 'eye'
  | 'eye-off'
  | 'x'
  | 'envelope'
  | 'question'
  | 'shield'
  | 'sun'
  | 'moon'
  | 'desktop'
  | 'palette'
  | 'no-symbol'
  | 'check'
  | 'paper-plane'
  | 'send'
  | 'lightning'
  | 'bolt'
  | 'mic'
  | 'pencil'
  | 'crown'
  | 'camera'
  | 'flag'
  | 'bookmark-filled'
  | 'sparkles'
  | 'archive'
  | 'external-link'
  | 'download'
  | 'info'
  | 'play'
  | 'pause'
  | 'link'
  | 'whatsapp'
  | 'refresh';

const iconMap: Record<IconName, IconType> = {
  star: HiOutlineStar,
  heart: HiOutlineHeart,
  'heart-filled': HiHeart,
  like: HiOutlineHeart,
  'like-filled': HiHeart,
  bookmark: HiOutlineBookmark,
  calendar: HiOutlineCalendar,
  'calendar-days': HiOutlineCalendarDays,
  comment: HiOutlineChatBubbleLeftRight,
  chat: HiOutlineChatBubbleLeftRight,
  message: HiOutlineChatBubbleLeftRight,
  'book-open': HiOutlineBookOpen,
  chart: HiOutlineChartBar,
  cog: HiOutlineCog6Tooth,
  bell: HiOutlineBell,
  search: HiOutlineMagnifyingGlass,
  plus: HiOutlinePlus,
  bars: HiOutlineBars3,
  'chevron-left': HiOutlineChevronLeft,
  'chevron-right': HiOutlineChevronRight,
  'chevron-down': HiOutlineChevronDown,
  'ellipsis-h': HiOutlineEllipsisHorizontal,
  user: HiOutlineUser,
  users: HiOutlineUsers,
  'users-plus': HiOutlineUserPlus,
  'group-add': HiOutlineUserPlus,
  'plus-circle': HiOutlinePlusCircle,
  'user-group': HiOutlineUsers,
  brain: LuBrain,
  filter: LuFilter,
  'user-plus': LuUserPlus,
  'user-minus': LuUserMinus,
  'user-check': LuUserCheck,
  home: HiOutlineHome,
  globe: HiOutlineGlobeAlt,
  lock: HiOutlineLockClosed,
  bolt: HiOutlineBolt,
  paperclip: HiOutlinePaperClip,
  smile: HiOutlineFaceSmile,
  'face-smile': HiOutlineFaceSmile,
  share: HiOutlineShare,
  image: HiOutlinePhoto,
  'file-text': HiOutlineDocumentText,
  trash: HiOutlineTrash,
  video: HiOutlineVideoCamera,
  phone: HiOutlinePhone,
  'map-pin': HiOutlineMapPin,
  'graduation-cap': HiOutlineAcademicCap,
  clock: HiOutlineClock,
  eye: HiOutlineEye,
  'eye-off': HiOutlineEyeSlash,
  x: HiOutlineXMark,
  envelope: HiOutlineEnvelope,
  question: HiOutlineQuestionMarkCircle,
  shield: HiOutlineShieldCheck,
  sun: HiOutlineSun,
  moon: HiOutlineMoon,
  desktop: HiOutlineComputerDesktop,
  palette: HiOutlinePaintBrush,
  'no-symbol': HiOutlineNoSymbol,
  check: HiOutlineCheck,
  'paper-plane': HiOutlinePaperAirplane,
  send: HiOutlinePaperAirplane,
  lightning: HiOutlineBolt,
  mic: LuMic,
  pencil: HiOutlinePencilSquare,
  crown: LuCrown,
  camera: HiOutlineCamera,
  flag: HiOutlineFlag,
  'bookmark-filled': HiBookmark,
  sparkles: HiOutlineSparkles,
  archive: HiOutlineArchiveBox,
  'external-link': HiOutlineArrowTopRightOnSquare,
  download: HiOutlineArrowDownTray,
  info: HiOutlineInformationCircle,
  play: HiOutlinePlay,
  pause: HiOutlinePause,
  link: HiOutlinePaperClip,
  whatsapp: FaWhatsapp,
  refresh: HiOutlineArrowPath,
};

type IconProps = React.SVGProps<SVGSVGElement> & { name: IconName };

export const Icon: React.FC<IconProps> = ({ name, className, ...rest }) => {
  const Cmp = iconMap[name] || HiOutlineStar;
  return <Cmp className={className} {...rest} />;
};

export default Icon;


