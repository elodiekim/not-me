import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../../components/ui';

interface FaqItem {
  q: string;
  koQ: string;
  a: string;
  koA: string;
}

const FAQS: FaqItem[] = [
  {
    q: 'What is NotMe?',
    koQ: 'NotMe가 뭔가요?',
    a: 'An app for small, weird, or awkward problems — a cockroach, a spider on the ceiling, a box too heavy to lift alone. Request help, and a nearby Hero picks it up.',
    koA: '바퀴벌레, 천장의 거미, 혼자 들기 힘든 짐처럼 애매하고 이상한 문제를 위한 앱이에요. 도움을 요청하면 근처 히어로가 받아줘요.',
  },
  {
    q: 'How does the reward work?',
    koQ: '리워드는 어떻게 전달되나요?',
    a: "You set the reward amount when you request help. NotMe doesn't process payments — the reward is handled directly between you and your Hero once the mission is done.",
    koA: '요청할 때 리워드 금액을 직접 정해요. NotMe는 결제를 대신 처리하지 않고, 미션이 끝난 후 요청자와 히어로가 직접 주고받아요.',
  },
  {
    q: 'How do I become a Hero?',
    koQ: '히어로가 되려면 어떻게 하나요?',
    a: 'Open a nearby mission from the map and accept it. Some missions may require Hero approval first, shown on the mission itself.',
    koA: '지도에서 근처 미션을 열어 수락하면 돼요. 일부 미션은 히어로 승인이 먼저 필요할 수 있고, 그 경우 미션 화면에 표시돼요.',
  },
  {
    q: 'Can I cancel a request after someone accepts it?',
    koQ: '히어로가 수락한 뒤에도 요청을 취소할 수 있나요?',
    a: "Yes, from the mission's status screen. Your Hero will see that it was cancelled.",
    koA: '네, 미션 상태 화면에서 가능해요. 히어로에게도 취소됐다는 게 보여요.',
  },
  {
    q: 'How do reviews work?',
    koQ: '리뷰는 어떻게 동작하나요?',
    a: "After a mission is completed, the requester can leave a star rating and an optional comment. It's shown on that mission and counted toward the Hero's overall rating.",
    koA: '미션이 완료되면 요청자가 별점과 선택적으로 코멘트를 남길 수 있어요. 그 미션 화면에서 보이고, 히어로의 전체 평점에도 반영돼요.',
  },
  {
    q: 'How do I delete my account?',
    koQ: '계정은 어떻게 삭제하나요?',
    a: 'Settings → Delete Account. This signs you out and the account can’t be used to sign back in.',
    koA: '설정 → 계정 탈퇴에서 할 수 있어요. 로그아웃되고, 이 계정으로 다시 로그인할 수 없어요.',
  },
];

function FaqCard({ item }: { item: FaqItem }) {
  return (
    <Card>
      <View className="gap-1.5">
        <Text className="text-sm font-sans-semibold text-text-primary">{item.q}</Text>
        <Text className="font-sans text-xs text-text-secondary">{item.koQ}</Text>
        <Text className="mt-2 font-sans text-sm leading-5 text-text-primary">{item.a}</Text>
        <Text className="font-sans text-xs leading-5 text-text-secondary">{item.koA}</Text>
      </View>
    </Card>
  );
}

export function HelpScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="px-6 py-4">
        <View className="flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={8}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={24} color="#111111" />
          </Pressable>
          <Text className="ml-4 text-lg font-sans-semibold text-text-primary">Help</Text>
        </View>
        <Text className="ml-10 font-sans text-sm text-text-secondary">도움말</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
        {FAQS.map((item) => (
          <FaqCard key={item.q} item={item} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
